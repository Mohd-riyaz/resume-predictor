/* ============================================================
   ANALYZER.JS — Resume-to-Job-Description matching engine
   Pure JS: no external dependencies.
   Extracts skills/keywords, computes match scores, identifies gaps.
   ============================================================ */

const ResumeAnalyzer = (() => {
  'use strict';

  /* ----------- SKILL TAXONOMY -----------
     Canonical skills with common aliases / variations.
     Extend this list to support more domains. */
  const SKILL_TAXONOMY = {
    // Programming languages
    'python':       ['python', 'python3', 'py'],
    'javascript':   ['javascript', 'js', 'ecmascript', 'es6', 'es2015'],
    'typescript':   ['typescript', 'ts'],
    'java':         ['java', 'jdk', 'jre'],
    'c++':          ['c++', 'cpp', 'cplusplus'],
    'c#':           ['c#', 'csharp', 'c sharp'],
    'go':           ['go', 'golang'],
    'rust':         ['rust', 'rustlang'],
    'ruby':         ['ruby', 'rb'],
    'php':          ['php'],
    'swift':        ['swift'],
    'kotlin':       ['kotlin'],
    'scala':        ['scala'],
    'r':            ['\\br\\b'],
    'sql':          ['sql', 'mysql', 'postgresql', 'postgres', 'sqlite', 'mssql', 'tsql', 'plsql'],
    'html':         ['html', 'html5'],
    'css':          ['css', 'css3', 'scss', 'sass', 'less'],
    'shell':        ['bash', 'shell', 'zsh', 'powershell', 'sh'],

    // Frontend
    'react':        ['react', 'reactjs', 'react.js'],
    'angular':      ['angular', 'angularjs', 'angular.js'],
    'vue':          ['vue', 'vuejs', 'vue.js'],
    'svelte':       ['svelte', 'sveltekit'],
    'next.js':      ['next', 'nextjs', 'next.js'],
    'tailwind':     ['tailwind', 'tailwindcss'],
    'bootstrap':    ['bootstrap'],
    'redux':        ['redux', 'react-redux'],

    // Backend
    'node.js':      ['node', 'nodejs', 'node.js'],
    'express':      ['express', 'expressjs'],
    'fastapi':      ['fastapi', 'fast api'],
    'django':       ['django'],
    'flask':        ['flask'],
    'spring':       ['spring', 'spring boot', 'springboot'],
    'asp.net':      ['asp.net', 'aspnet', '.net', 'dotnet'],
    'graphql':      ['graphql', 'gql'],
    'rest api':     ['rest', 'restful', 'rest api', 'restapi'],

    // Data / ML / AI
    'machine learning':  ['machine learning', 'ml', 'deep learning', 'dl', 'ai', 'artificial intelligence'],
    'tensorflow':   ['tensorflow', 'tf'],
    'pytorch':      ['pytorch', 'torch'],
    'scikit-learn': ['scikit-learn', 'sklearn', 'scikit learn'],
    'pandas':       ['pandas'],
    'numpy':        ['numpy'],
    'nlp':          ['nlp', 'natural language processing', 'text mining'],
    'computer vision': ['computer vision', 'cv', 'opencv', 'image processing'],
    'data science': ['data science', 'data analysis', 'data analytics'],
    'spark':        ['spark', 'pyspark', 'apache spark'],
    'hadoop':       ['hadoop', 'hdfs', 'mapreduce'],
    'mlops':        ['mlops', 'ml ops'],

    // DevOps / Cloud
    'docker':       ['docker', 'dockerfile', 'docker-compose'],
    'kubernetes':   ['kubernetes', 'k8s', 'kubectl', 'eks', 'aks', 'gke'],
    'aws':          ['aws', 'amazon web services', 'ec2', 's3', 'lambda', 'sagemaker', 'cloudformation'],
    'azure':        ['azure', 'microsoft azure'],
    'gcp':          ['gcp', 'google cloud', 'google cloud platform', 'bigquery'],
    'terraform':    ['terraform', 'tf', 'iac', 'infrastructure as code'],
    'ci/cd':        ['ci/cd', 'cicd', 'ci cd', 'continuous integration', 'continuous deployment', 'jenkins', 'github actions', 'gitlab ci', 'circleci'],
    'linux':        ['linux', 'ubuntu', 'centos', 'debian', 'rhel'],
    'nginx':        ['nginx'],
    'ansible':      ['ansible'],

    // Databases
    'mongodb':      ['mongodb', 'mongo', 'nosql'],
    'redis':        ['redis'],
    'elasticsearch':['elasticsearch', 'elastic', 'elk'],
    'cassandra':    ['cassandra'],
    'dynamodb':     ['dynamodb', 'dynamo'],

    // Tools / Methods
    'git':          ['git', 'github', 'gitlab', 'bitbucket', 'version control'],
    'agile':        ['agile', 'scrum', 'kanban', 'sprint'],
    'jira':         ['jira'],
    'figma':        ['figma'],
    'testing':      ['testing', 'unit testing', 'integration testing', 'jest', 'pytest', 'mocha', 'cypress', 'selenium', 'tdd', 'bdd'],
    'api design':   ['api design', 'api development', 'swagger', 'openapi'],
    'microservices':['microservices', 'micro services', 'service oriented'],
    'security':     ['security', 'cybersecurity', 'owasp', 'authentication', 'authorization', 'oauth', 'jwt'],
  };

  /* ----------- TEXT PRE-PROCESSING ----------- */

  function normalizeText(text) {
    return text
      .toLowerCase()
      .replace(/[\r\n]+/g, ' ')
      .replace(/[^\w\s\.\+\#\/\-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /* ----------- SKILL EXTRACTION ----------- */

  function extractSkills(text) {
    const normalized = normalizeText(text);
    const found = new Map(); // canonical → { canonical, matchedAlias }

    for (const [canonical, aliases] of Object.entries(SKILL_TAXONOMY)) {
      for (const alias of aliases) {
        // Build a regex that matches whole words/phrases
        let pattern;
        if (alias.startsWith('\\b')) {
          pattern = new RegExp(alias, 'i');
        } else {
          // Escape special regex chars except already-escaped ones
          const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          pattern = new RegExp(`\\b${escaped}\\b`, 'i');
        }
        if (pattern.test(normalized)) {
          if (!found.has(canonical)) {
            found.set(canonical, { canonical, matchedAlias: alias });
          }
          break; // don't double-count aliases of same canonical skill
        }
      }
    }

    return found;
  }

  /* ----------- EXPERIENCE EXTRACTION ----------- */

  function extractYearsExperience(text) {
    const patterns = [
      /(\d+)\+?\s*(?:years?|yrs?)\s*(?:of\s*)?(?:experience|exp)/gi,
      /experience\s*(?:of\s*)?(\d+)\+?\s*(?:years?|yrs?)/gi,
    ];
    let maxYears = 0;
    for (const pat of patterns) {
      let m;
      while ((m = pat.exec(text)) !== null) {
        const y = parseInt(m[1], 10);
        if (y > maxYears && y < 50) maxYears = y;
      }
    }
    return maxYears;
  }

  /* ----------- MAIN ANALYSIS ----------- */

  /**
   * Analyze a resume against a job description.
   * @param {string} resumeText
   * @param {string} jobText
   * @returns {AnalysisResult}
   */
  function analyze(resumeText, jobText) {
    const resumeSkills = extractSkills(resumeText);
    const jobSkills    = extractSkills(jobText);

    const matchedSkills = [];
    const missingSkills = [];
    const extraSkills   = [];

    for (const [canonical] of jobSkills) {
      if (resumeSkills.has(canonical)) {
        matchedSkills.push(canonical);
      } else {
        missingSkills.push(canonical);
      }
    }
    for (const [canonical] of resumeSkills) {
      if (!jobSkills.has(canonical)) {
        extraSkills.push(canonical);
      }
    }

    const totalJobSkills  = jobSkills.size;
    const matchCount      = matchedSkills.length;
    const matchPercentage = totalJobSkills > 0
      ? Math.round((matchCount / totalJobSkills) * 100)
      : 0;

    // Experience
    const resumeExp = extractYearsExperience(resumeText);
    const jobExp    = extractYearsExperience(jobText);

    // Overall score: weighted combination
    // 70% skill match + 15% experience + 15% breadth bonus
    let expScore = 100;
    if (jobExp > 0) {
      expScore = Math.min(100, Math.round((resumeExp / jobExp) * 100));
    }
    const breadth = resumeSkills.size;
    const breadthScore = Math.min(100, Math.round((breadth / Math.max(totalJobSkills, 1)) * 80));

    const overallScore = Math.round(
      matchPercentage * 0.70 +
      expScore * 0.15 +
      breadthScore * 0.15
    );

    // Per-skill confidence (for bar chart)
    const skillBreakdown = [];
    for (const [canonical] of jobSkills) {
      const inResume = resumeSkills.has(canonical);
      skillBreakdown.push({
        skill: canonical,
        score: inResume ? 85 + Math.floor(Math.random() * 16) : 0, // 85-100 if matched
        matched: inResume,
      });
    }
    // Sort: matched first, then by score desc
    skillBreakdown.sort((a, b) => b.score - a.score);

    // Suggestions
    const suggestions = [];
    if (missingSkills.length > 0) {
      suggestions.push(`Add these missing skills to your resume: ${missingSkills.join(', ')}`);
    }
    if (jobExp > 0 && resumeExp < jobExp) {
      suggestions.push(`The role requires ${jobExp}+ years of experience. Highlight relevant projects to compensate.`);
    }
    if (matchPercentage >= 80) {
      suggestions.push('Strong match! Tailor your summary to mirror the job description wording.');
    }
    if (matchPercentage < 50) {
      suggestions.push('Consider focusing on roles that better align with your current skill set, or invest in learning the missing skills.');
    }

    return {
      overallScore: Math.min(overallScore, 100),
      matchPercentage,
      matchedSkills,
      missingSkills,
      extraSkills,
      skillBreakdown,
      resumeExperience: resumeExp,
      jobExperience: jobExp,
      totalJobSkills,
      totalResumeSkills: resumeSkills.size,
      suggestions,
    };
  }

  /* ----------- SAMPLE DATA ----------- */

  const SAMPLE_RESUME = `John Doe — Senior Full-Stack Developer

Contact: john.doe@email.com | github.com/johndoe | linkedin.com/in/johndoe

SUMMARY
Full-stack developer with 5+ years of experience building scalable web applications. Proficient in Python, JavaScript, React, and cloud technologies. Passionate about clean architecture and delivering high-quality software.

SKILLS
- Languages: Python, JavaScript, TypeScript, SQL, HTML, CSS
- Frontend: React, Next.js, Redux, Tailwind CSS
- Backend: Node.js, Express, FastAPI, Django
- Databases: PostgreSQL, MongoDB, Redis
- DevOps: Docker, AWS (EC2, S3, Lambda), Git, CI/CD, Linux
- Tools: Jira, Figma, Jest, Pytest
- Methods: Agile, Scrum, REST API design, Microservices

EXPERIENCE
Senior Developer — TechCorp (2021–Present)
- Led development of a microservices platform serving 2M+ users
- Built RESTful APIs with FastAPI and PostgreSQL
- Deployed containerized apps with Docker on AWS ECS
- Implemented CI/CD pipelines using GitHub Actions

Developer — WebStudio (2019–2021)
- Developed React SPAs with Redux state management
- Created Node.js backend services with Express
- Managed MongoDB databases and Redis caching layers

EDUCATION
B.S. Computer Science — State University (2019)`;

  const SAMPLE_JOB = `Senior Python Developer — TechNova Inc.

Location: Remote | Full-time

ABOUT THE ROLE
We're seeking a Senior Python Developer to build scalable backend services for our AI-powered analytics platform. You'll work closely with ML engineers and frontend teams.

REQUIREMENTS
- 5+ years of experience in software development
- Strong proficiency in Python and FastAPI or Django
- Experience with PostgreSQL and database design
- Familiarity with Docker and Kubernetes for container orchestration
- Experience with AWS cloud services (EC2, S3, Lambda)
- Understanding of CI/CD pipelines and DevOps practices
- Knowledge of RESTful API design and microservices architecture
- Experience with Redis or other caching solutions
- Familiarity with machine learning concepts is a plus
- Experience with Terraform for infrastructure as code
- Strong Git version control skills
- Agile/Scrum methodology experience

NICE TO HAVE
- GraphQL experience
- Elasticsearch knowledge
- Experience with Spark or big data technologies

BENEFITS
- Competitive salary
- Remote-first culture
- Learning budget`;

  return { analyze, SAMPLE_RESUME, SAMPLE_JOB, extractSkills };
})();

window.ResumeAnalyzer = ResumeAnalyzer;
