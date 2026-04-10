/* ============================================================
   PHYSICS ENGINE — Lightweight 2-D rigid-body simulation
   Anti-gravity drift, mouse force-field, AABB collisions,
   boundary bounce, click-attract, 3D slow-rotate for cards.
   ============================================================ */

class Vec2 {
  constructor(x = 0, y = 0) { this.x = x; this.y = y; }
  add(v)   { return new Vec2(this.x + v.x, this.y + v.y); }
  sub(v)   { return new Vec2(this.x - v.x, this.y - v.y); }
  mul(s)   { return new Vec2(this.x * s, this.y * s); }
  len()    { return Math.hypot(this.x, this.y); }
  norm()   { const l = this.len(); return l ? this.mul(1 / l) : new Vec2(); }
  dot(v)   { return this.x * v.x + this.y * v.y; }
  clone()  { return new Vec2(this.x, this.y); }
}

class Body {
  constructor(el) {
    this.el   = el;
    this.mass = parseFloat(el.dataset.mass) || 1;
    this.id   = el.dataset.id || '';

    const rect = el.getBoundingClientRect();
    this.w = rect.width  || 100;
    this.h = rect.height || 40;

    // Scatter across viewport with padding
    const pad = 40;
    this.pos = new Vec2(
      pad + Math.random() * (window.innerWidth  - this.w - pad * 2),
      pad + Math.random() * (window.innerHeight - this.h - pad * 2)
    );

    // Random initial velocity — anti-gravity bias
    const angle = Math.random() * Math.PI * 2;
    const speed = 12 + Math.random() * 25;
    this.vel = new Vec2(Math.cos(angle) * speed, Math.sin(angle) * speed);

    // Slow 3D rotation
    this.rotX = Math.random() * 4 - 2;
    this.rotY = Math.random() * 4 - 2;
    this.rotZ = Math.random() * 2 - 1;
    this.rotVelX = (Math.random() - 0.5) * 0.12;
    this.rotVelY = (Math.random() - 0.5) * 0.12;
    this.rotVelZ = (Math.random() - 0.5) * 0.05;

    this.restitution = 0.5;
    this.damping     = 0.996;
    this.force       = new Vec2();
  }

  get cx() { return this.pos.x + this.w / 2; }
  get cy() { return this.pos.y + this.h / 2; }

  applyForce(f) {
    this.force = this.force.add(f);
  }

  /** Re-measure element dimensions (call after DOM changes) */
  measure() {
    const rect = this.el.getBoundingClientRect();
    if (rect.width > 0) this.w = rect.width;
    if (rect.height > 0) this.h = rect.height;
  }
}

class PhysicsWorld {
  constructor() {
    this.bodies = [];
    this.mouse = new Vec2(-9999, -9999);
    this.mouseActive = false;
    this.mouseForceRadius = 200;
    this.mouseForceStrength = 2400;
    this.antiGravityForce = -10;
    this.lateralDrift = 5;
    this.paused = false;
  }

  addBody(body) {
    this.bodies.push(body);
    return body;
  }

  clear() {
    this.bodies = [];
  }

  setMouse(x, y) {
    this.mouse = new Vec2(x, y);
    this.mouseActive = true;
  }

  step(dt) {
    if (this.paused) return;
    const W = window.innerWidth;
    const H = window.innerHeight;
    const now = performance.now();

    for (const b of this.bodies) {
      // Anti-gravity drift
      b.applyForce(new Vec2(
        Math.sin(now * 0.0003 + b.pos.x * 0.004) * this.lateralDrift,
        this.antiGravityForce / b.mass
      ));

      // Mouse repulsion
      if (this.mouseActive) {
        const dx = b.cx - this.mouse.x;
        const dy = b.cy - this.mouse.y;
        const dist = Math.hypot(dx, dy);
        if (dist < this.mouseForceRadius && dist > 1) {
          const str = (1 - dist / this.mouseForceRadius) * this.mouseForceStrength / b.mass;
          b.applyForce(new Vec2(dx / dist * str, dy / dist * str));
        }
      }

      // Integrate
      const acc = b.force.mul(1 / b.mass);
      b.vel = b.vel.add(acc.mul(dt)).mul(b.damping);

      // Speed cap
      const spd = b.vel.len();
      if (spd > 250) b.vel = b.vel.norm().mul(250);

      b.pos = b.pos.add(b.vel.mul(dt));
      b.force = new Vec2();

      // Boundary bounce
      if (b.pos.x < 0)          { b.pos.x = 0;          b.vel.x =  Math.abs(b.vel.x) * b.restitution; }
      if (b.pos.x + b.w > W)    { b.pos.x = W - b.w;    b.vel.x = -Math.abs(b.vel.x) * b.restitution; }
      if (b.pos.y < 0)          { b.pos.y = 0;          b.vel.y =  Math.abs(b.vel.y) * b.restitution; }
      if (b.pos.y + b.h > H)    { b.pos.y = H - b.h;    b.vel.y = -Math.abs(b.vel.y) * b.restitution; }

      // 3D rotation
      b.rotX += b.rotVelX;
      b.rotY += b.rotVelY;
      b.rotZ += b.rotVelZ;
    }

    this.resolveCollisions();
  }

  resolveCollisions() {
    const n = this.bodies.length;
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        this.collideAABB(this.bodies[i], this.bodies[j]);
      }
    }
  }

  collideAABB(a, b) {
    const overlapX = Math.min(a.pos.x + a.w, b.pos.x + b.w) - Math.max(a.pos.x, b.pos.x);
    const overlapY = Math.min(a.pos.y + a.h, b.pos.y + b.h) - Math.max(a.pos.y, b.pos.y);
    if (overlapX <= 0 || overlapY <= 0) return;

    const dx = a.cx - b.cx;
    const dy = a.cy - b.cy;
    const totalMass = a.mass + b.mass;

    if (overlapX < overlapY) {
      const sign = dx > 0 ? 1 : -1;
      a.pos.x += overlapX * (b.mass / totalMass) * sign * 0.5;
      b.pos.x -= overlapX * (a.mass / totalMass) * sign * 0.5;
      const relVel = a.vel.x - b.vel.x;
      const impulse = relVel * 1.2;
      a.vel.x -= impulse * (b.mass / totalMass);
      b.vel.x += impulse * (a.mass / totalMass);
    } else {
      const sign = dy > 0 ? 1 : -1;
      a.pos.y += overlapY * (b.mass / totalMass) * sign * 0.5;
      b.pos.y -= overlapY * (a.mass / totalMass) * sign * 0.5;
      const relVel = a.vel.y - b.vel.y;
      const impulse = relVel * 1.2;
      a.vel.y -= impulse * (b.mass / totalMass);
      b.vel.y += impulse * (a.mass / totalMass);
    }

    a.rotVelZ += (Math.random() - 0.5) * 0.06;
    b.rotVelZ += (Math.random() - 0.5) * 0.06;
  }

  render() {
    for (const b of this.bodies) {
      const isCard = b.el.classList.contains('resume-card') || b.el.classList.contains('chart-panel');
      const rx = isCard ? b.rotX : b.rotX * 0.25;
      const ry = isCard ? b.rotY : b.rotY * 0.25;
      const rz = b.rotZ * 0.4;
      b.el.style.transform =
        `translate3d(${b.pos.x.toFixed(1)}px,${b.pos.y.toFixed(1)}px,0) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) rotateZ(${rz.toFixed(2)}deg)`;
    }
  }

  attractTo(targetPos, filterFn, strength = 600) {
    for (const b of this.bodies) {
      if (filterFn(b)) {
        const dir = targetPos.sub(new Vec2(b.cx, b.cy)).norm();
        b.applyForce(dir.mul(strength * b.mass));
      }
    }
  }

  scatter(strength = 280) {
    for (const b of this.bodies) {
      const angle = Math.random() * Math.PI * 2;
      const force = strength + Math.random() * 200;
      b.vel = new Vec2(Math.cos(angle) * force, Math.sin(angle) * force);
      b.rotVelZ += (Math.random() - 0.5) * 0.3;
    }
  }

  resetPositions() {
    const pad = 40;
    for (const b of this.bodies) {
      b.pos = new Vec2(
        pad + Math.random() * (window.innerWidth  - b.w - pad * 2),
        pad + Math.random() * (window.innerHeight - b.h - pad * 2)
      );
      b.vel = new Vec2((Math.random() - 0.5) * 30, (Math.random() - 0.5) * 30);
    }
  }
}

window.Vec2 = Vec2;
window.Body = Body;
window.PhysicsWorld = PhysicsWorld;
