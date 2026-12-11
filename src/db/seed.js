import { COLLECTIONS, DEFAULT_ROLES, BUILTIN_PAGE_SLUGS } from '../config/constants.js';
import { DEFAULT_THEMES, DEFAULT_TEMPLATES } from '../templates/themes/presets.js';
import { DEFAULT_IMAGES } from '../../public/assets/default-images.js';

export async function seedInitialData(db, options = {}) {
  const now = new Date().toISOString();
  const {
    siteName = 'Sakxu Portfolio',
    siteUrl = 'http://localhost:3000',
    siteDescription = 'Independent software engineer, product designer, and writer crafting resilient digital products.',
    defaultLanguage = 'en',
    timezone = 'UTC',
    selectedTemplate = 'minimal-developer',
    selectedTheme = 'pure-white',
    enabledPages = null,
    ownerName = 'Alex Mercer',
    ownerEmail = 'hello@example.com',
    avatarUrl = DEFAULT_IMAGES.avatar.url,
  } = options;

  // 1. Roles
  for (const role of DEFAULT_ROLES) {
    await db.collection(COLLECTIONS.ROLES).updateOne(
      { slug: role.slug },
      { $setOnInsert: { ...role, createdAt: now, updatedAt: now } },
      { upsert: true }
    );
  }

  // 2. Themes
  for (const theme of DEFAULT_THEMES) {
    await db.collection(COLLECTIONS.THEMES).updateOne(
      { slug: theme.slug },
      { $setOnInsert: { ...theme, createdAt: now, updatedAt: now } },
      { upsert: true }
    );
  }

  // 3. Templates
  for (const tpl of DEFAULT_TEMPLATES) {
    await db.collection(COLLECTIONS.TEMPLATES).updateOne(
      { slug: tpl.slug },
      { $setOnInsert: { ...tpl, createdAt: now, updatedAt: now } },
      { upsert: true }
    );
  }

  // 4. Categories
  const defaultCategories = [
    { slug: 'web-apps', name: 'Web Applications', type: 'project', description: 'Full-stack web platforms and tools' },
    { slug: 'design-systems', name: 'Design Systems', type: 'project', description: 'UI libraries and design tokens' },
    { slug: 'open-source', name: 'Open Source', type: 'project', description: 'Developer tools and libraries' },
    { slug: 'engineering', name: 'Engineering', type: 'blog', description: 'Architecture, performance, and systems' },
    { slug: 'design', name: 'Design', type: 'blog', description: 'Typography, interfaces, and craft' },
    { slug: 'essays', name: 'Essays', type: 'blog', description: 'Product thinking and reflections' },
  ];
  for (const cat of defaultCategories) {
    await db.collection(COLLECTIONS.CATEGORIES).updateOne(
      { slug: cat.slug, type: cat.type },
      { $setOnInsert: { ...cat, createdAt: now, updatedAt: now } },
      { upsert: true }
    );
  }

  // 5. Built-in Pages
  const enabledSet = Array.isArray(enabledPages) ? new Set(enabledPages) : null;
  for (const p of BUILTIN_PAGE_SLUGS) {
    const isEnabled = enabledSet ? enabledSet.has(p.slug) || p.slug === 'home' || p.slug === '404' : (p.enabled ?? true);
    const sections = getDefaultSectionsForSlug(p.slug, { siteName, ownerName, ownerEmail, avatarUrl });
    await db.collection(COLLECTIONS.PAGES).updateOne(
      { slug: p.slug },
      {
        $setOnInsert: {
          slug: p.slug,
          title: p.title,
          status: 'published',
          enabled: isEnabled,
          showInNav: p.showInNav,
          isBuiltin: true,
          order: p.order,
          locale: defaultLanguage,
          seo: {
            metaTitle: p.slug === 'home' ? siteName : `${p.title} — ${siteName}`,
            metaDescription: siteDescription,
            noIndex: p.slug === '404',
          },
          sections,
          createdAt: now,
          updatedAt: now,
        },
      },
      { upsert: true }
    );
  }

  // 6. Sample Projects
  const sampleProjects = [
    {
      slug: 'linear-telemetry-engine',
      title: 'Telemetry & Edge Observability Engine',
      summary: 'A sub-millisecond distributed tracing and metrics pipeline built for high-throughput edge networks.',
      description: 'Designed and engineered a lightweight observability pipeline capable of ingesting 250k events/sec with zero-allocation parsing and real-time anomaly detection.',
      category: 'web-apps',
      tags: ['Node.js', 'MongoDB', 'Redis', 'WebSockets'],
      status: 'completed',
      featured: true,
      order: 1,
      coverImage: DEFAULT_IMAGES.projectOne.url,
      coverAttribution: DEFAULT_IMAGES.projectOne.attribution,
      screenshots: [DEFAULT_IMAGES.projectOne.url, DEFAULT_IMAGES.projectTwo.url],
      githubUrl: 'https://github.com/example/telemetry-engine',
      liveUrl: 'https://example.com/telemetry',
      timeline: 'Q1 2026 — Q2 2026',
      features: ['Zero-dependency ingestion agent', 'Real-time percentile histograms', 'Automated Slack & webhook alerting'],
      views: 0,
      createdAt: now,
      updatedAt: now,
    },
    {
      slug: 'atelier-design-system',
      title: 'Atelier Design System & Token Compiler',
      summary: 'Accessible, framework-agnostic UI primitives and multi-brand CSS token pipeline.',
      description: 'Crafted a comprehensive design system powering 14 internal and customer-facing products with strict WCAG AA contrast compliance and zero runtime CSS-in-JS overhead.',
      category: 'design-systems',
      tags: ['CSS3', 'Vanilla JS', 'Accessibility', 'Figma Tokens'],
      status: 'completed',
      featured: true,
      order: 2,
      coverImage: DEFAULT_IMAGES.projectThree.url,
      coverAttribution: DEFAULT_IMAGES.projectThree.attribution,
      screenshots: [DEFAULT_IMAGES.projectThree.url],
      githubUrl: 'https://github.com/example/atelier-ds',
      liveUrl: 'https://example.com/atelier',
      timeline: 'Q3 2025 — Q4 2025',
      features: ['Automated WCAG contrast verification', 'Zero-runtime CSS custom properties', 'Keyboard-first focus management'],
      views: 0,
      createdAt: now,
      updatedAt: now,
    },
    {
      slug: 'chronicle-analytics',
      title: 'Chronicle Privacy-First Analytics',
      summary: 'Cookie-free web analytics dashboard with real-time funnel tracking and lightweight beacon.',
      description: 'Built an independent analytics platform respecting user privacy without sacrificing actionable product insights.',
      category: 'open-source',
      tags: ['JavaScript', 'MongoDB Aggregation', 'REST API'],
      status: 'in-progress',
      featured: true,
      order: 3,
      coverImage: DEFAULT_IMAGES.projectTwo.url,
      coverAttribution: DEFAULT_IMAGES.projectTwo.attribution,
      screenshots: [DEFAULT_IMAGES.projectTwo.url],
      githubUrl: 'https://github.com/example/chronicle',
      liveUrl: 'https://example.com/chronicle',
      timeline: '2026 — Present',
      features: ['1.2KB gzipped client beacon', 'GDPR/CCPA compliant by default', 'Custom event funnels'],
      views: 0,
      createdAt: now,
      updatedAt: now,
    },
  ];
  for (const proj of sampleProjects) {
    await db.collection(COLLECTIONS.PROJECTS).updateOne(
      { slug: proj.slug },
      { $setOnInsert: proj },
      { upsert: true }
    );
  }

  // 7. Sample Blog Posts
  const samplePosts = [
    {
      slug: 'designing-calm-software-interfaces',
      title: 'Designing Calm Software Interfaces That Age Well',
      excerpt: 'Why restraint, typographic hierarchy, and predictable motion outperform visual noise in modern web applications.',
      content: `## Restraint as a Design Principle\n\nGreat interfaces feel inevitable. Instead of competing for attention with heavy gradients and gratuitous shadows, calm software relies on crisp spacing, deliberate typography, and subtle state transitions.\n\n### 1. Hierarchy Through Weight and Space\n\nBefore reaching for another border or card background, try adjusting vertical rhythm and type contrast.\n\n\`\`\`css\n.surface {\n  background: var(--bg-surface);\n  border: 1px solid var(--border-subtle);\n  transition: border-color 180ms ease;\n}\n\`\`\`\n\n### 2. Respecting User Preferences\n\nAlways honor \`prefers-reduced-motion\` and system color schemes so the interface adapts effortlessly to every visitor.`,
      category: 'design',
      tags: ['UI Design', 'Typography', 'CSS'],
      coverImage: DEFAULT_IMAGES.blogTwo.url,
      coverAttribution: DEFAULT_IMAGES.blogTwo.attribution,
      authorName: ownerName,
      status: 'published',
      publishedAt: now,
      readingTime: 4,
      allowComments: true,
      views: 0,
      createdAt: now,
      updatedAt: now,
    },
    {
      slug: 'zero-dependency-security-in-nodejs',
      title: 'Practical Security Patterns in Modern Node.js',
      excerpt: 'Implementing scrypt password hashing, AES-256-GCM secret encryption, and timing-safe HMAC verification using native Node APIs.',
      content: `## Relying on the Standard Library\n\nModern Node.js ships with battle-tested cryptographic primitives in \`node:crypto\`. Reducing third-party dependency surface area makes your application easier to audit and deploy to serverless runtimes.\n\n### Timing-Safe Comparisons\n\nAlways use \`crypto.timingSafeEqual\` when comparing tokens or HMAC signatures to prevent timing side-channel attacks.`,
      category: 'engineering',
      tags: ['Node.js', 'Security', 'Architecture'],
      coverImage: DEFAULT_IMAGES.blogOne.url,
      coverAttribution: DEFAULT_IMAGES.blogOne.attribution,
      authorName: ownerName,
      status: 'published',
      publishedAt: now,
      readingTime: 5,
      allowComments: true,
      views: 0,
      createdAt: now,
      updatedAt: now,
    },
  ];
  for (const post of samplePosts) {
    await db.collection(COLLECTIONS.BLOG_POSTS).updateOne(
      { slug: post.slug },
      { $setOnInsert: post },
      { upsert: true }
    );
  }

  // 8. Navigation
  const existingNavCount = await db.collection(COLLECTIONS.NAVIGATION).countDocuments();
  if (existingNavCount === 0) {
    await db.collection(COLLECTIONS.NAVIGATION).insertMany([
      { location: 'header', label: 'Home', url: '/', order: 1, target: '_self', isButton: false, children: [] },
      { location: 'header', label: 'About', url: '/about', order: 2, target: '_self', isButton: false, children: [] },
      { location: 'header', label: 'Projects', url: '/projects', order: 3, target: '_self', isButton: false, children: [] },
      { location: 'header', label: 'Blog', url: '/blog', order: 4, target: '_self', isButton: false, children: [] },
      { location: 'header', label: 'Contact', url: '/contact', order: 5, target: '_self', isButton: true, children: [] },
      { location: 'footer', label: 'Resume', url: '/resume', order: 1, target: '_self', isButton: false, children: [] },
      { location: 'footer', label: 'Privacy Policy', url: '/privacy-policy', order: 2, target: '_self', isButton: false, children: [] },
      { location: 'footer', label: 'Terms of Service', url: '/terms-of-service', order: 3, target: '_self', isButton: false, children: [] },
    ]);
  }

  // 9. Email Templates
  const emailTemplates = [
    {
      key: 'contact_notification',
      name: 'Contact Form Notification',
      subject: '[{{siteName}}] New message from {{name}}',
      html: '<h2>New Contact Submission</h2><p><strong>From:</strong> {{name}} ({{email}})</p><p><strong>Subject:</strong> {{subject}}</p><p><strong>Message:</strong></p><blockquote>{{message}}</blockquote>',
    },
    {
      key: 'contact_confirmation',
      name: 'Contact Confirmation',
      subject: 'Thanks for reaching out — {{siteName}}',
      html: '<p>Hi {{name}},</p><p>Thank you for your message. I have received it and will get back to you shortly.</p><p>Best,<br/>{{siteName}}</p>',
    },
    {
      key: 'password_reset',
      name: 'Password Reset',
      subject: 'Reset your password — {{siteName}}',
      html: '<p>Hello {{name}},</p><p>Click the link below to reset your password (valid for 1 hour):</p><p><a href="{{resetUrl}}">{{resetUrl}}</a></p>',
    },
    {
      key: 'welcome_email',
      name: 'Welcome Email',
      subject: 'Welcome to {{siteName}}',
      html: '<p>Welcome {{name}},</p><p>Your account on {{siteName}} is ready. Visit your dashboard at <a href="{{adminUrl}}">{{adminUrl}}</a>.</p>',
    },
    {
      key: 'security_alert',
      name: 'Security Alert',
      subject: 'Security Alert on {{siteName}}',
      html: '<p>Hello {{name}},</p><p>A security event occurred on your account: <strong>{{event}}</strong> from IP {{ip}} at {{timestamp}}.</p>',
    },
    {
      key: 'admin_invitation',
      name: 'Administrator Invitation',
      subject: 'You have been invited to {{siteName}}',
      html: '<p>Hello,</p><p>You have been invited to join {{siteName}} as <strong>{{role}}</strong>. Complete your setup here: <a href="{{inviteUrl}}">{{inviteUrl}}</a></p>',
    },
  ];
  for (const tpl of emailTemplates) {
    await db.collection(COLLECTIONS.EMAIL_TEMPLATES).updateOne(
      { key: tpl.key },
      { $setOnInsert: { ...tpl, createdAt: now, updatedAt: now } },
      { upsert: true }
    );
  }

  // 10. Default English Translations
  await db.collection(COLLECTIONS.TRANSLATIONS).updateOne(
    { locale: 'en' },
    {
      $setOnInsert: {
        locale: 'en',
        name: 'English',
        isDefault: true,
        strings: {
          'nav.home': 'Home',
          'nav.about': 'About',
          'nav.projects': 'Projects',
          'nav.blog': 'Blog',
          'nav.contact': 'Contact',
          'home.featuredProjects': 'Featured Projects',
          'home.latestPosts': 'Latest Writing',
          'home.skills': 'Capabilities & Stack',
          'contact.send': 'Send Message',
          'common.readMore': 'Read more',
          'common.viewProject': 'View Project',
        },
        createdAt: now,
        updatedAt: now,
      },
    },
    { upsert: true }
  );

  // 11. Website Settings
  await db.collection(COLLECTIONS.WEBSITE_SETTINGS).updateOne(
    { _id: 'global' },
    {
      $set: {
        installed: true,
        installedAt: now,
        siteName,
        siteUrl,
        siteDescription,
        defaultLanguage,
        timezone,
        activeTheme: selectedTheme,
        activeTemplate: selectedTemplate,
        logoUrl: '',
        faviconUrl: '',
        maintenanceMode: false,
        comingSoonMode: false,
        loadingAnimation: 'minimal-bar',
        announcementBanner: { enabled: false, text: '', url: '' },
        cookieConsent: { enabled: true, text: 'This site uses essential cookies for session security and privacy-friendly analytics.' },
        analyticsEnabled: true,
        commentsEnabled: true,
        registrationEnabled: false,
        navLogoPlacement: 'left',
        stickyNav: true,
        profile: {
          name: ownerName,
          title: 'Software Engineer & Product Designer',
          bio: siteDescription,
          avatarUrl,
          availabilityStatus: 'Available for select projects',
          location: 'Remote / Worldwide',
          email: ownerEmail,
          cvUrl: '/resume',
          socials: [
            { platform: 'github', label: 'GitHub', url: 'https://github.com' },
            { platform: 'linkedin', label: 'LinkedIn', url: 'https://linkedin.com' },
            { platform: 'x', label: 'X / Twitter', url: 'https://x.com' },
          ],
          skills: [
            { name: 'Node.js & TypeScript', category: 'Backend', level: 95 },
            { name: 'MongoDB & Redis', category: 'Data', level: 90 },
            { name: 'UI/UX & Design Systems', category: 'Design', level: 92 },
            { name: 'Cloud & Serverless', category: 'Infrastructure', level: 88 },
          ],
          experience: [
            { role: 'Principal Product Engineer', company: 'Independent Studio', period: '2024 — Present', summary: 'Architecting high-performance web applications and design systems for ambitious startups.' },
            { role: 'Senior Software Engineer', company: 'Linear-scale SaaS', period: '2021 — 2024', summary: 'Led core platform performance, reducing p95 latency by 62% across distributed services.' },
          ],
          education: [
            { degree: 'B.S. in Computer Science', school: 'University of Technology', period: '2017 — 2021', summary: 'Focus on distributed systems and human-computer interaction.' },
          ],
          certificates: [
            { name: 'AWS Certified Solutions Architect', issuer: 'Amazon Web Services', year: '2025' },
            { name: 'MongoDB Associate Developer', issuer: 'MongoDB University', year: '2024' },
          ],
          services: [
            { title: 'Full-Stack Web Engineering', description: 'End-to-end architecture, API design, and production deployment.', price: 'Project-based' },
            { title: 'Design Systems & UI Craft', description: 'Accessible, fast, and cohesive component libraries.', price: 'Retainer' },
          ],
          testimonials: [
            { quote: 'Rare combination of deep systems engineering and refined visual taste.', author: 'Elena Vance', role: 'VP of Product' },
            { quote: 'Delivered ahead of schedule with documentation and test coverage that set a new bar.', author: 'Marcus Chen', role: 'CTO' },
          ],
        },
        seo: {
          googleVerification: '',
          bingVerification: '',
          defaultOgImage: DEFAULT_IMAGES.workspaceHero.url,
          redirects: [],
        },
        updatedAt: now,
      },
    },
    { upsert: true }
  );
}

function getDefaultSectionsForSlug(slug, ctx) {
  if (slug === 'home') {
    return [
      {
        id: 'sec-hero',
        type: 'hero',
        data: {
          badge: 'Available for select projects',
          heading: `Hi, I'm ${ctx.ownerName}. I design and build resilient software.`,
          subheading: 'Full-stack engineer and product designer focused on calm interfaces, fast architectures, and thoughtful developer tools.',
          primaryBtnText: 'View Projects',
          primaryBtnUrl: '/projects',
          secondaryBtnText: 'Get in Touch',
          secondaryBtnUrl: '/contact',
          imageUrl: ctx.avatarUrl,
        },
        style: { alignment: 'left', spacing: 'lg', animation: 'fade-up', visibleDesktop: true, visibleMobile: true },
      },
      {
        id: 'sec-projects',
        type: 'projects',
        data: { heading: 'Featured Work', limit: 3, featuredOnly: true },
        style: { alignment: 'left', spacing: 'md', animation: 'fade-up', visibleDesktop: true, visibleMobile: true },
      },
      {
        id: 'sec-skills',
        type: 'skills',
        data: { heading: 'Core Capabilities' },
        style: { alignment: 'left', spacing: 'md', animation: 'fade-up', visibleDesktop: true, visibleMobile: true },
      },
      {
        id: 'sec-contact-cta',
        type: 'buttons',
        data: {
          heading: "Let's build something enduring together.",
          buttons: [
            { label: 'Start a Conversation', url: '/contact', variant: 'primary' },
            { label: 'Read My Writing', url: '/blog', variant: 'secondary' },
          ],
        },
        style: { alignment: 'center', spacing: 'lg', animation: 'fade-up', visibleDesktop: true, visibleMobile: true },
      },
    ];
  }
  if (slug === 'faq') {
    return [
      {
        id: 'sec-faq',
        type: 'faq',
        data: {
          heading: 'Frequently Asked Questions',
          items: [
            { q: 'Are you available for freelance or advisory work?', a: 'Yes, I take on a limited number of product engineering and design engagements each quarter.' },
            { q: 'What is your typical tech stack?', a: 'Node.js, MongoDB, Redis, modern CSS, and cloud-native serverless or containerized infrastructure.' },
          ],
        },
        style: { alignment: 'left', spacing: 'md', animation: 'fade-up', visibleDesktop: true, visibleMobile: true },
      },
    ];
  }
  if (slug === 'privacy-policy') {
    return [
      {
        id: 'sec-privacy',
        type: 'text',
        data: {
          heading: 'Privacy Policy',
          body: 'We respect your privacy. This website collects minimal, anonymized analytics and only stores personal information you voluntarily submit through the contact form.',
        },
        style: { alignment: 'left', spacing: 'md', animation: 'none', visibleDesktop: true, visibleMobile: true },
      },
    ];
  }
  if (slug === 'terms-of-service') {
    return [
      {
        id: 'sec-terms',
        type: 'text',
        data: {
          heading: 'Terms of Service',
          body: 'All content, case studies, and original photography on this site are owned by the site author unless otherwise attributed.',
        },
        style: { alignment: 'left', spacing: 'md', animation: 'none', visibleDesktop: true, visibleMobile: true },
      },
    ];
  }
  return [];
}
