import React, { useState, useMemo, useEffect } from 'react';
import { useTheme } from '../../context/ThemeContext';
import { apiClient } from '../../api/client';
import { API_ENDPOINTS } from '../../api/endpoints';

// Verified, active, topic-specific YouTube video pools (multi-option per topic for zero repeats & random variety)
const TOPIC_VIDEO_POOLS = {
  html: [
    ['pQN-pnXPaVg', 'HTML Full Course — Build a Website Tutorial'],
    ['mU6anWqZJcc', 'Learn HTML5 & Semantic Structure From Scratch'],
  ],
  css: [
    ['n4R2E7O-Ngo', 'CSS Full Course — Flexbox, Grid & Layouts'],
    ['HGTJBPNC-Gw', 'HTML & CSS Styling Bootcamp'],
  ],
  'responsive design': [
    ['G3e-cpL7ofc', 'Responsive Web Design — Beginner to Pro'],
    ['n4R2E7O-Ngo', 'Responsive Layouts with CSS Grid & Flexbox'],
  ],
  'frontend tech': [
    ['zJSY8tbf_ys', 'Frontend Web Development Full Bootcamp'],
    ['nu_pCVPKzTk', 'Modern Frontend & Responsive Systems'],
  ],
  javascript: [
    ['jS4aFq5-91M', 'JavaScript Programming Full Course'],
    ['W6NZfCO5SIk', 'JavaScript Fundamentals Crash Course'],
    ['hdI2bqOjy3c', 'Modern JavaScript From The Beginning'],
  ],
  typescript: [
    ['d56mG7DezGs', 'TypeScript Full Course for Beginners'],
    ['BCg4U1FzODs', 'TypeScript Crash Course & Strict Types'],
  ],
  react: [
    ['bMknfKXIFA8', 'React JS Complete Course'],
    ['CgkZ7MvWUAA', 'React Full Course with Projects'],
  ],
  'next.js': [
    ['ZVnjOPwW4ZA', 'Next.js App Router & TypeScript Course'],
    ['843nec-IvW0', 'Next.js 7-Hour Full Stack Course'],
  ],
  angular: [['3qBXWUpoPHo', 'Angular Full Course with TypeScript']],
  'vue.js': [['qZXt1Aom3Cs', 'Vue 3 Crash Course & Composition API']],
  vue: [['qZXt1Aom3Cs', 'Vue 3 Crash Course & Composition API']],
  'ui/ux': [
    ['c9Wg6Cb_YlU', 'UI/UX Wireframing & Design in Figma'],
    ['jwCmIBJ8Jtc', 'UI Design Principles for Developers'],
  ],
  'backend tech': [
    ['Oe421EPjeBE', 'Backend Architecture, Express & REST APIs'],
    ['f2EqECiTBL8', 'Complete Node.js Backend Course'],
  ],
  'node.js': [
    ['TlB_eWDSMt4', 'Node.js Architecture for Beginners'],
    ['Oe421EPjeBE', 'Node.js & Express API Mastery'],
    ['fBNz5xF-Kx4', 'Node.js Crash Course'],
  ],
  python: [
    ['rfscVS0vtbw', 'Python for Beginners Full Course'],
    ['XKHEtdqhLK8', 'Python 12-Hour Comprehensive Bootcamp'],
    ['_uQrJ0TkZlc', 'Python Complete Tutorial'],
    ['ix9cRaBkVe0', 'Python Fast-Track Masterclass'],
  ],
  java: [
    ['A74TOX803D0', 'Java Programming Full Course'],
    ['vtPkZShrvXQ', 'Java & Spring Boot Backend Engineering'],
  ],
  'spring boot': [['vtPkZShrvXQ', 'Spring Boot & JPA Complete Course']],
  django: [['o0XbHvKxw7Y', 'Django For Everybody Full Course']],
  flask: [['Z1RJmh_O435', 'Python Flask Web Framework Tutorial']],
  sql: [
    ['HXV3zeRR3h4', 'SQL Full Database Course for Beginners'],
    ['ztHopE5Wnpc', 'Relational Database Schemas & SQL'],
  ],
  databases: [
    ['ztHopE5Wnpc', 'Database Design & Modeling Full Course'],
    ['ofme2o29ngU', 'MongoDB NoSQL Crash Course'],
    ['HXV3zeRR3h4', 'SQL & Relational Databases Course'],
  ],
  'database design': [
    ['ztHopE5Wnpc', 'Database Design & Normalization Full Course'],
    ['ofme2o29ngU', 'NoSQL & Document Database Modeling'],
  ],
  apis: [
    ['ed8SzALpx1Q', 'GraphQL & Modern API Design Full Course'],
    ['Oe421EPjeBE', 'RESTful APIs with Node.js & Express'],
    ['vtPkZShrvXQ', 'Enterprise APIs with Spring Boot'],
  ],
  'system design': [
    ['m8Icp_Cid5o', 'System Design for Beginners Complete Course'],
    ['xpDnVSmNFX0', 'System Design Basics: Horizontal Scaling'],
  ],
  'system architecture': [
    ['xpDnVSmNFX0', 'Scalable Distributed System Architecture'],
    ['m8Icp_Cid5o', 'System Design Patterns & Load Balancing'],
  ],
  devops: [
    ['j5Zsa_eOXeY', 'DevOps Engineering Beginners Course'],
    ['kTp5xUtcalw', 'Containers, CI/CD & Kubernetes DevOps'],
  ],
  docker: [
    ['pg19Z8LL06w', 'Docker Crash Course for Beginners'],
    ['kTp5xUtcalw', 'Docker & Kubernetes Hands-On'],
  ],
  kubernetes: [
    ['X48VuDVv0do', 'Kubernetes 4-Hour Complete Course'],
    ['kTp5xUtcalw', 'Kubernetes & Container Orchestration Lab'],
  ],
  'ci/cd': [['R8_veQiYBjI', 'GitHub Actions CI/CD Complete Guide']],
  automation: [
    ['KuiAiUyuDY4', 'Complete Guide to Ansible Automation'],
    ['FaXVZ60o8L8', 'Ansible Playbooks, Testing & Linting'],
    ['R8_veQiYBjI', 'Automated CI/CD Pipeline Workflows'],
  ],
  'infrastructure as code': [
    ['7xngnjfIlK4', 'Complete Terraform IaC Course'],
    ['KuiAiUyuDY4', 'Ansible Infrastructure Provisioning'],
  ],
  terraform: [['7xngnjfIlK4', 'Terraform Complete Course — Automate AWS']],
  monitoring: [
    ['h4Sl21AKiDg', 'How Prometheus Monitoring Works'],
    ['xEi-UKYCIYI', 'Grafana & Prometheus Dashboards as Code'],
  ],
  prometheus: [
    ['h4Sl21AKiDg', 'Prometheus & Alertmanager Explained'],
    ['xEi-UKYCIYI', 'Prometheus & Grafana Metrics Stack'],
  ],
  'performance tuning': [
    ['vFbim_U1Lmc', 'App Performance Optimization Best Practices'],
    ['Q_H4hrUez80', 'Distributed Systems Performance for SRE'],
  ],
  aws: [['SOTamWNgDKc', 'AWS Certified Cloud Practitioner Training']],
  finops: [['SOTamWNgDKc', 'AWS Cloud Architecture & FinOps Control']],
  azure: [['NKEFWyqJ5XA', 'Microsoft Azure Fundamentals AZ-900']],
  gcp: [['EN4fEbcFC_A', 'Google Cloud Platform Full Course']],
  linux: [
    ['ZtqBQ68cfJc', '50 Essential Linux Commands Course'],
    ['Vz4ZuZxaMuc', 'Linux Kernel & Shell Scripting Mastery'],
  ],
  git: [['RGOj5yH7evk', 'Git and GitHub Full Crash Course']],
  swift: [
    ['CwA1VWP0Ldw', 'Swift Programming Full Course'],
    ['b1oC7sLIgpI', 'SwiftUI & Modern iOS Architecture'],
  ],
  kotlin: [['blKkRoZPxLc', 'Android & Kotlin Development Masterclass']],
  'react native': [
    ['0-S5a0eXPoc', 'React Native Full Tutorial for Beginners'],
    ['a_SthPXtV6c', 'Master React Native with Expo Router'],
    ['AkEnidfZnCU', 'Build Production Mobile Apps in React Native'],
  ],
  flutter: [['VPvVD8t02U8', 'Flutter & Dart 37-Hour Cross-Platform Course']],
  'mobile ui/ux': [['zw64APcBiHw', 'Mobile App UI/UX Design From Scratch in Figma']],
  'app store deployment': [
    ['vFbim_U1Lmc', 'Mobile Performance & Release Engineering'],
    ['a_SthPXtV6c', 'Expo Router & Mobile Store Deployment'],
  ],
  unity: [
    ['AmGSEH7QcDg', 'Learn Unity Game Development Complete Course'],
    ['gB1F9G0JXOo', 'Unity Beginners Game Dev Tutorial'],
    ['j48drWjiso0', 'How to Make a Video Game in Unity'],
  ],
  'unreal engine': [
    ['6UlU_FsicK8', 'Unreal Engine 5 Full Beginner Course'],
    ['k-zMkzmduqI', 'Unreal Engine 5 Starter Course'],
  ],
  'c++': [['8jLOx1hD3_o', 'Modern C++ 31-Hour Full Course']],
  'c#': [
    ['GhQdlIFylQ8', 'C# Programming Full Course for Beginners'],
    ['wxznTygnRfQ', 'C# Complete Programming Masterclass'],
  ],
  '3d graphics': [
    ['45MIykWBUNc', '3D Graphics Programming with OpenGL & C++'],
    ['58Tn2xB8kIE', '3D Web Graphics with Blender & Three.js'],
  ],
  'game physics': [
    ['5z681bX8UHE', 'Game Physics & Collision Architecture'],
    ['7XjXlqf8b6A', '3D Physics & Line Tracing Mechanics'],
  ],
  r: [['_V8eKsto3Ug', 'R Programming Language Full Course']],
  statistics: [
    ['xxpc-hpkn28', 'Statistics Full University Course'],
    ['Gv9_4yMHFhI', 'Statistical Intuitions & ML Math'],
  ],
  'machine learning': [
    ['i_LwzRVP7bg', 'Machine Learning for Everybody Full Course'],
    ['jGwO_UgTS7I', 'Stanford CS229 Machine Learning'],
    ['Gv9_4yMHFhI', 'Gentle Introduction to Machine Learning'],
  ],
  'deep learning': [
    ['V_xro1bcAuA', 'PyTorch for Deep Learning 26-Hour Course'],
    ['tPYj3fFJGjk', 'Deep Neural Networks with TensorFlow 2.0'],
  ],
  tensorflow: [['tPYj3fFJGjk', 'TensorFlow 2.0 Complete Course']],
  pytorch: [['V_xro1bcAuA', 'PyTorch Deep Learning Bootcamp']],
  mlops: [
    ['ua-CiDNNj30', 'End-to-End Data Science & ML Pipelines'],
    ['eMOA1pPVUc4', 'Python Pandas & Data Pipeline Operations'],
  ],
  'data visualization': [
    ['r-uOLxNrNk8', 'Data Visualization with Matplotlib & Seaborn'],
    ['aHaOIvR00So', 'Tableau 6-Hour Visual Analytics Course'],
    ['AGrl-H87pRU', 'Power BI Dashboard Mastery'],
  ],
  excel: [['OOWAk2aLEfk', 'Excel Data Analytics Full Course']],
  tableau: [['aHaOIvR00So', 'Tableau Full 6-Hour Course']],
  'power bi': [['AGrl-H87pRU', 'Power BI Dashboard Full Course']],
  'network security': [
    ['qiQR5rTSshw', 'Computer Networking & Security Engineering'],
    ['U_P23dq_U80', 'Network Defense & Protocols'],
  ],
  firewalls: [['qiQR5rTSshw', 'Network Firewalls, Routing & OSI Defense']],
  siem: [['Fr7dWrlZo2I', 'SOC Analyst & SIEM Threat Monitoring Course']],
  'threat detection': [
    ['nzZkKoREEGo', 'Cyber Security & Threat Detection Masterclass'],
    ['Fr7dWrlZo2I', 'SOC Log Correlation & SIEM Rules'],
  ],
  'incident response': [['MsGl6lX-YaI', 'Incident Detection & Response (Google Cybersecurity)']],
  'security tools': [
    ['4t4kBkMsDbQ', 'Nmap & Security Recon Tools Masterclass'],
    ['Vz4ZuZxaMuc', 'Kali Linux Security Toolkit'],
  ],
  'vulnerability assessment': [
    ['4t4kBkMsDbQ', 'Network Vulnerability Scanning with Nmap'],
    ['3Kq1MIfTWCE', 'Network Penetration Testing Full Course'],
  ],
  'ethical hacking': [['3Kq1MIfTWCE', 'Ethical Hacking & Penetration Testing Course']],
  'web security': [['WkDQTivDoW0', 'Web Security & XSS Vulnerabilities Explained']],
  'cloud security': [['qiQR5rTSshw', 'Cloud Networking & Security Architecture']],
  security: [
    ['nzZkKoREEGo', 'Cyber Security Foundations Complete Course'],
    ['MsGl6lX-YaI', 'Security Operations & Incident Response'],
  ],
  'kali linux': [['Vz4ZuZxaMuc', 'Linux & Security Tools for Ethical Hackers']],
  figma: [
    ['jwCmIBJ8Jtc', 'Figma UI/UX Design Complete Course'],
    ['c9Wg6Cb_YlU', 'Figma Wireframe & Mockup Tutorial'],
    ['IOVFRMuPeVQ', 'Figma Components & Interactive Prototyping'],
  ],
  'adobe xd': [['68w2VwalD5w', 'Adobe XD UI/UX Design Full Course']],
  'visual design': [['yNDgFK2Jj1E', 'Visual Design Principles (Google UX Certificate)']],
  typography: [
    ['QrNi9FmdlxY', 'Typography Tutorial — 10 Golden Rules'],
    ['xnqdvs4zp2o', 'Ultimate Guide to Typography in UI Design'],
  ],
  'color theory': [['KMS3VwGh3HY', 'How to Choose & Apply UI Color Palettes']],
  'design systems': [['gnRxVgXsAJM', 'Scalable Figma Design Systems & UI Kits']],
  wireframing: [['D4NyQ5iOMF0', 'Figma UX Wireframing Tutorial']],
  prototyping: [
    ['IOVFRMuPeVQ', 'Figma Interactive Prototyping & Flows'],
    ['gnRxVgXsAJM', 'Component Systems & Interactive Prototypes'],
  ],
  'user research': [
    ['jwCmIBJ8Jtc', 'UX Design Process & User Research'],
    ['zw64APcBiHw', 'Mobile User Research & UX Flow Design'],
  ],
  'usability testing': [['n8MnoJyl3W4', 'Usability Testing 101 (Nielsen Norman Group)']],
  'project planning': [
    ['hHPAc0LFfZA', 'Project Planning for Beginners (Google PM)'],
    ['TSL5LtJjg_k', 'PMP Project Planning & Scheduling'],
  ],
  agile: [
    ['2vyqP4i7bXU', 'Agile Project Management Complete Course'],
    ['ISi0D16PmzI', 'User Story Mapping & Agile Workflows'],
  ],
  scrum: [['SWdhqiX6p9k', 'Scrum Framework & Sprints Explained']],
  jira: [
    ['GPOWZSxEslU', 'Learn Jira in 20 Minutes — Boards & Sprints'],
    ['bUv1YI_bT0g', 'Atlassian Jira Agile Project Workflows'],
  ],
  'risk management': [['kXkVV7PFWgE', 'Risk Management Basics (Google Project Management)']],
  'stakeholder management': [['TSL5LtJjg_k', 'PMP Stakeholder & Team Management Course']],
  'stakeholder communication': [['TSL5LtJjg_k', 'Executive Stakeholder Communication & Alignment']],
  budgeting: [['hHPAc0LFfZA', 'Project Scope, Budgets & Milestone Planning']],
  'product strategy': [
    ['B41el3pfL1w', 'Product Strategy & Lifecycle Management'],
    ['y8siQJUk5xc', 'Product Management & Vision Course'],
  ],
  'market research': [['y8siQJUk5xc', 'Product Market Research & Discovery']],
  'user stories': [['SRRQCDZQ6G4', 'How to Write Agile User Stories & Epics']],
  roadmapping: [['ISi0D16PmzI', 'Product Roadmapping & Story Mapping']],
};

const GENERAL_FALLBACK_POOL = [
  ['m8Icp_Cid5o', 'System Design for Beginners Complete Course'],
  ['RGOj5yH7evk', 'Git and GitHub Crash Course'],
  ['ZtqBQ68cfJc', '50 Essential Linux Commands Course'],
  ['xpDnVSmNFX0', 'Distributed System Architecture Basics'],
  ['KLlXCFG5TnA', 'Coding Interview Patterns & Data Structures'],
  ['nu_pCVPKzTk', 'Full Stack Web Engineering Bootcamp'],
  ['rfscVS0vtbw', 'Python for Beginners Full Course'],
  ['bMknfKXIFA8', 'React JS Complete Course'],
  ['j5Zsa_eOXeY', 'DevOps Engineering Beginners Course'],
  ['c9Wg6Cb_YlU', 'UI/UX Design in Figma'],
  ['nzZkKoREEGo', 'Cyber Security Foundations'],
  ['r-uOLxNrNk8', 'Data Visualization with Python'],
];

const ALL_TOPIC_KEYS_SORTED = Object.keys(TOPIC_VIDEO_POOLS).sort((a, b) => b.length - a.length);

// Extract explicit 11-char YouTube ID from URL ONLY (returns null for Coursera/Udemy/etc.)
function extractExactYoutubeId(url) {
  if (!url || typeof url !== 'string') return null;
  const match = url.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/);
  return match && match[1] ? match[1] : null;
}

// Boundary-safe lookup matching TOPIC_VIDEO_POOLS without single-char collisions
function findMatchingTopicPool(topicOrTitle) {
  const clean = (topicOrTitle || '').trim().toLowerCase();
  if (!clean) return [];

  if (TOPIC_VIDEO_POOLS[clean]) {
    return TOPIC_VIDEO_POOLS[clean];
  }

  for (const key of ALL_TOPIC_KEYS_SORTED) {
    if (key.length <= 3 || clean.length <= 3) {
      const escapedKey = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(`(?:^|[^a-z0-9+#])${escapedKey}(?:$|[^a-z0-9+#])`, 'i');
      const escapedClean = clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const revRegex = new RegExp(`(?:^|[^a-z0-9+#])${escapedClean}(?:$|[^a-z0-9+#])`, 'i');
      if (regex.test(clean) || revRegex.test(key)) {
        return TOPIC_VIDEO_POOLS[key];
      }
    } else if (clean.includes(key) || key.includes(clean)) {
      return TOPIC_VIDEO_POOLS[key];
    }
  }
  return [];
}

// Seeded rotation helper so clicking Shuffle picks fresh non-repeating videos per topic
function pickRotated(arr, seed, usedIds) {
  if (!arr || arr.length === 0) return null;
  const len = arr.length;
  for (let offset = 0; offset < len; offset++) {
    const candidate = arr[(seed + offset) % len];
    const vid = Array.isArray(candidate) ? candidate[0] : candidate;
    if (!usedIds.has(vid)) {
      return candidate;
    }
  }
  return null;
}

export default function CourseAndVideoRecommendations({
  role = 'Software Engineer',
  courses = [],
  videos = null,
  missingSkills = [],
  initialCategory = 'videos'
}) {
  const { isDark } = useTheme();

  // Active top-level tab: 'videos' | 'courses'
  const [activeMainTab, setActiveMainTab] = useState(initialCategory);

  // Course filter: 'all' | 'gaps' | 'free' | 'cert'
  const [courseFilter, setCourseFilter] = useState('all');

  // Dynamic shuffle support (server + client local seed)
  const [shuffleSeed, setShuffleSeed] = useState(0);
  const [shuffledOverrideVideos, setShuffledOverrideVideos] = useState(null);
  const [isShuffling, setIsShuffling] = useState(false);

  // Instant inline video playing ID (plays directly inside the card without leaving page!)
  const [inlinePlayingId, setInlinePlayingId] = useState(null);

  // Optional Fullscreen overlay video state
  const [playingVideo, setPlayingVideo] = useState(null);

  const effectiveVideos = shuffledOverrideVideos || videos;

  // Video category filter
  const [activeVideoCat, setActiveVideoCat] = useState(
    (effectiveVideos?.skill_gaps?.length > 0 || missingSkills?.length > 0) ? 'skill_gaps' : 'resume_writing'
  );

  // Clear local shuffle override when role or parent videos update
  useEffect(() => {
    setShuffledOverrideVideos(null);
    setInlinePlayingId(null);
  }, [role, videos]);

  // Keep activeVideoCat synced when dynamic skill_gaps arrive asynchronously
  useEffect(() => {
    const hasSkillGaps = (effectiveVideos?.skill_gaps?.length > 0) || (missingSkills?.length > 0);
    if (hasSkillGaps) {
      setActiveVideoCat((prev) => (prev === 'resume_writing' && !shuffledOverrideVideos ? 'skill_gaps' : prev));
    } else if (activeVideoCat === 'skill_gaps') {
      setActiveVideoCat('resume_writing');
    }
  }, [effectiveVideos?.skill_gaps?.length, missingSkills?.length]);

  const handleShuffleVideos = async () => {
    setIsShuffling(true);
    setInlinePlayingId(null);
    const nextSeed = shuffleSeed + 1;
    setShuffleSeed(nextSeed);

    try {
      const skillsParam = (missingSkills && missingSkills.length > 0)
        ? `&missing_skills=${encodeURIComponent(missingSkills.join(','))}`
        : '';
      const res = await apiClient(
        `${API_ENDPOINTS.COURSES}?role=${encodeURIComponent(role)}${skillsParam}&shuffle=1&_t=${Date.now()}`
      );
      if (res && res.videos) {
        setShuffledOverrideVideos(res.videos);
      }
    } catch (err) {
      // Offline / local fallback still applies via incremented shuffleSeed
      console.warn('Could not shuffle from backend, using local randomized pool:', err);
    } finally {
      setIsShuffling(false);
    }
  };

  const getYoutubeEmbed = (id) => {
    const safeId = extractExactYoutubeId(id) || id || 'm8Icp_Cid5o';
    return `https://www.youtube.com/embed/${safeId}?autoplay=1&rel=0&modestbranding=1&playsinline=1`;
  };

  const getYoutubeThumbnail = (id) => {
    const safeId = extractExactYoutubeId(id) || id || 'm8Icp_Cid5o';
    return `https://img.youtube.com/vi/${safeId}/hqdefault.jpg`;
  };

  // Detect platform info for Curated Courses
  const getPlatformInfo = (url) => {
    if (!url) return { name: 'Direct Link', icon: 'fas fa-link', color: 'text-gray-500', bg: 'bg-gray-100 text-gray-700' };
    const lower = url.toLowerCase();
    if (lower.includes('youtube.com') || lower.includes('youtu.be')) {
      return { name: 'YouTube', icon: 'fab fa-youtube', color: 'text-red-500', bg: 'bg-red-50 text-red-600 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-900/50' };
    }
    if (lower.includes('udemy.com')) {
      return { name: 'Udemy', icon: 'fas fa-graduation-cap', color: 'text-purple-500', bg: 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-900/50' };
    }
    if (lower.includes('coursera.org')) {
      return { name: 'Coursera', icon: 'fas fa-university', color: 'text-blue-500', bg: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-900/50' };
    }
    if (lower.includes('codecademy.com')) {
      return { name: 'Codecademy', icon: 'fas fa-laptop-code', color: 'text-emerald-500', bg: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900/50' };
    }
    if (lower.includes('udacity.com')) {
      return { name: 'Udacity', icon: 'fas fa-certificate', color: 'text-cyan-500', bg: 'bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-950/40 dark:text-cyan-300 dark:border-cyan-900/50' };
    }
    if (lower.includes('frontendmasters.com')) {
      return { name: 'Frontend Masters', icon: 'fas fa-code', color: 'text-amber-500', bg: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900/50' };
    }
    return { name: 'Course Platform', icon: 'fas fa-book-open', color: 'text-pink-500', bg: 'bg-pink-50 text-pink-700 border-pink-200 dark:bg-pink-950/40 dark:text-pink-300 dark:border-pink-900/50' };
  };

  // Check if course maps to any missing skill
  const getMappedMissingSkill = (title) => {
    if (!missingSkills || missingSkills.length === 0) return null;
    const lowerTitle = title.toLowerCase();
    for (const sk of missingSkills) {
      if (lowerTitle.includes(sk.toLowerCase())) return sk;
    }
    return null;
  };

  // Normalized courses (ONLY true YouTube URLs get Watch Now inline playback; Coursera/Udemy open external link properly)
  const normalizedCourses = useMemo(() => {
    if (!Array.isArray(courses)) return [];
    return courses.map((c) => {
      let title = '';
      let url = '';
      if (Array.isArray(c)) {
        title = c[0] || 'Recommended Course';
        url = c[1] || '#';
      } else if (typeof c === 'object' && c !== null) {
        title = c.title || c.name || 'Recommended Course';
        url = c.url || c.link || '#';
      } else {
        title = String(c);
        url = '#';
      }
      const ytId = extractExactYoutubeId(url);
      const isFree = title.toLowerCase().includes('[free]') || !!ytId;
      const platform = getPlatformInfo(url);
      const mappedSkill = getMappedMissingSkill(title);
      return {
        title,
        url,
        isFree,
        platform,
        mappedSkill,
        isYoutube: !!ytId,
        ytId,
      };
    });
  }, [courses, missingSkills]);

  // Filtered courses
  const filteredCourses = useMemo(() => {
    if (courseFilter === 'gaps') {
      return normalizedCourses.filter((c) => !!c.mappedSkill);
    }
    if (courseFilter === 'free') {
      return normalizedCourses.filter((c) => c.isFree);
    }
    if (courseFilter === 'cert') {
      return normalizedCourses.filter((c) => !c.isFree);
    }
    return normalizedCourses;
  }, [normalizedCourses, courseFilter]);

  // Build structured video categories with STRICT ZERO-DUPLICATE IDs across every displayed video
  const videoCategories = useMemo(() => {
    const rawResume = effectiveVideos?.resume || {};
    const rawInterview = effectiveVideos?.interview || {};
    const rawSkillGaps = effectiveVideos?.skill_gaps || [];

    const globalUsedIds = new Set();

    // Helper: ensures every resolved video item has a valid, globally-unique YouTube ID
    const resolveUniqueItem = (title, rawUrl, index) => {
      const explicitId = extractExactYoutubeId(rawUrl);
      const pool = findMatchingTopicPool(title);
      const seed = shuffleSeed + index;

      // Use backend-supplied explicit ID if not yet used AND no local shuffle rotation overrides it
      if (explicitId && !globalUsedIds.has(explicitId) && (!shuffledOverrideVideos || shuffleSeed === 0)) {
        globalUsedIds.add(explicitId);
        return {
          title,
          url: `https://youtu.be/${explicitId}`,
          id: explicitId,
        };
      }

      // When shuffling locally or deduplicating: pick first unused ID from matching topic pool
      if (pool.length > 0) {
        const picked = pickRotated(pool, seed, globalUsedIds);
        if (picked) {
          const [pickedId, pickedTitle] = picked;
          globalUsedIds.add(pickedId);
          return {
            title: title || pickedTitle,
            url: `https://youtu.be/${pickedId}`,
            id: pickedId,
          };
        }
      }

      // If explicitId is still unused, keep it
      if (explicitId && !globalUsedIds.has(explicitId)) {
        globalUsedIds.add(explicitId);
        return {
          title,
          url: `https://youtu.be/${explicitId}`,
          id: explicitId,
        };
      }

      // Final unique fallback from GENERAL_FALLBACK_POOL (never repeats a used video)
      const fallback = pickRotated(GENERAL_FALLBACK_POOL, seed, globalUsedIds) || GENERAL_FALLBACK_POOL[index % GENERAL_FALLBACK_POOL.length];
      globalUsedIds.add(fallback[0]);
      return {
        title: title || fallback[1],
        url: `https://youtu.be/${fallback[0]}`,
        id: fallback[0],
      };
    };

    const normalizeList = (rawList) => {
      return (rawList || []).map((entry, idx) => {
        const title = Array.isArray(entry) ? entry[0] : (entry?.title || 'Technical Training');
        const url = Array.isArray(entry) ? entry[1] : (entry?.url || '');
        return resolveUniqueItem(title, url, idx);
      });
    };

    const dynamicGapItems = rawSkillGaps.length > 0
      ? normalizeList(rawSkillGaps)
      : (missingSkills && missingSkills.length > 0)
        ? missingSkills.slice(0, 6).map((sk, idx) => {
            const pool = findMatchingTopicPool(sk);
            const picked = pickRotated(pool, shuffleSeed + idx, globalUsedIds)
              || pickRotated(GENERAL_FALLBACK_POOL, shuffleSeed + idx, globalUsedIds)
              || GENERAL_FALLBACK_POOL[idx % GENERAL_FALLBACK_POOL.length];
            globalUsedIds.add(picked[0]);
            return {
              title: `${sk}: ${picked[1]}`,
              url: `https://youtu.be/${picked[0]}`,
              id: picked[0],
            };
          })
        : [];

    const defaultResumeWriting = rawResume['Resume Writing'] || [
      ["Write an Incredible Resume: 5 Golden Rules [Free]", "https://youtu.be/Tt08KmFfIYQ"],
      ["8 Tips for Writing a Winning Resume [Free]", "https://youtu.be/u75hUSShvnc"],
      ["How to Write a Powerful Resume or CV [Free]", "https://youtu.be/3agP4x8LYFM"],
      ["How to Write a Professional Resume Guide [Free]", "https://youtu.be/y8YH0Qbu5h4"],
    ];

    const defaultResumeDesign = rawResume['Resume Design'] || [
      ["How to Create the Perfect Tech Resume [Free]", "https://youtu.be/GyjzOKdaioU"],
      ["Don't Get Rejected By AI & ATS Scanners [Free]", "https://youtu.be/KFaugkGVeNQ"],
      ["Clean LaTeX & Minimalist Resume Formatting [Free]", "https://youtu.be/BYUy1yvjHxE"],
    ];

    const defaultTechInterview = rawInterview['Technical Interviews'] || [
      ["Coding Interview Patterns & HashMaps [Free]", "https://youtu.be/KLlXCFG5TnA"],
      ["Mock Google Coding Interview Walkthrough [Free]", "https://youtu.be/4tYoVx0QoN0"],
      ["10 Essential Algorithms & Data Structures [Free]", "https://youtu.be/Ge0Udbws1kc"],
      ["System Design for Technical Interviews [Free]", "https://youtu.be/m8Icp_Cid5o"],
    ];

    const defaultBehavioral = rawInterview['Behavioral Interviews'] || [
      ["Behavioral Interviews: STAR vs CARL Method [Free]", "https://youtu.be/gZ2354BH0a0"],
      ["8 Common Interview Questions & Best Answers [Free]", "https://youtu.be/1mHjMNZZvFo"],
      ["Overcome Interview Nerves & Communicate Clearly [Free]", "https://youtu.be/7_aAicmPB3A"],
      ["Mastering Difficult Interview Questions [Free]", "https://youtu.be/WfdtKbAJOmE"],
    ];

    const defaultTips = rawInterview['Interview Tips'] || [
      ["5 Best Last-Minute Tech Interview Tips [Free]", "https://youtu.be/BOvAAoxM4vg"],
      ["Top Interview Tips & Nonverbal Communication [Free]", "https://youtu.be/HG68Ymazo18"],
      ["Software Engineer Interview Questions & Answers [Free]", "https://youtu.be/IBjM-F56qS0"],
      ["How to Ace a Job Interview: 10 Crucial Tips [Free]", "https://youtu.be/KukmClH1KoA"],
    ];

    return [
      ...(dynamicGapItems.length > 0 ? [{
        id: 'skill_gaps',
        title: '🎯 Role & Skill Masterclasses',
        icon: 'fas fa-bullseye',
        badge: `${dynamicGapItems.length} Topic Videos`,
        items: dynamicGapItems,
      }] : []),
      {
        id: 'resume_writing',
        title: 'Resume Writing & ATS',
        icon: 'fas fa-file-signature',
        badge: 'High Impact',
        items: normalizeList(defaultResumeWriting),
      },
      {
        id: 'resume_design',
        title: 'Resume Design & Layout',
        icon: 'fas fa-palette',
        badge: 'Visual Polish',
        items: normalizeList(defaultResumeDesign),
      },
      {
        id: 'technical_interview',
        title: 'Technical & System Design',
        icon: 'fas fa-code',
        badge: 'Tech Rounds',
        items: normalizeList(defaultTechInterview),
      },
      {
        id: 'behavioral_interview',
        title: 'Behavioral Interviews',
        icon: 'fas fa-comments',
        badge: 'HR & Culture',
        items: normalizeList(defaultBehavioral),
      },
      {
        id: 'interview_tips',
        title: 'Career & Interview Strategy',
        icon: 'fas fa-sack-dollar',
        badge: 'Offer Prep',
        items: normalizeList(defaultTips),
      },
    ];
  }, [effectiveVideos, missingSkills, shuffleSeed, shuffledOverrideVideos]);

  const activeVideosList = useMemo(() => {
    const cat = videoCategories.find((c) => c.id === activeVideoCat);
    return cat ? cat.items : (videoCategories[0]?.items || []);
  }, [videoCategories, activeVideoCat]);

  const gapCoursesCount = normalizedCourses.filter((c) => !!c.mappedSkill).length;

  return (
    <div className={`rounded-3xl border p-6 sm:p-8 my-8 shadow-xl transition-[transform,background-color,border-color,color,box-shadow,opacity] duration-200 ease-ui-out relative overflow-hidden ${
      isDark
        ? 'bg-gradient-to-br from-[#111827] via-[#1E293B] to-[#0F172A] border-white/15 text-white shadow-black/40'
        : 'bg-gradient-to-br from-white via-[#FFF5F8] to-[#FFF0F5] border-pink-200/90 text-[#2E0F1D] shadow-[0_12px_40px_rgba(244,114,182,0.1)]'
    }`}>
      {/* Decorative Glow */}
      <div className="absolute top-0 right-1/4 w-96 h-96 rounded-full bg-rose-500/10 blur-3xl pointer-events-none" />

      {/* Main Header Strip */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-pink-200/50 dark:border-white/10 pb-6 relative z-10">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-2xl">⚡</span>
            <h3 className="text-xl sm:text-2xl font-extrabold font-poppins tracking-tight">
              Instant Learning &amp; Topic Video Masterclasses
            </h3>
            <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-red-500/15 text-red-500 border border-red-500/20 uppercase tracking-widest">
              Live In-Page Player
            </span>
          </div>
          <p className="text-xs sm:text-sm text-gray-600 dark:text-slate-300 mt-1 max-w-2xl">
            Every skill displays a unique, topic-matched masterclass with zero repeats. Click any card to play immediately on this page for <span className="font-bold text-rose-500">{role}</span>.
          </p>
        </div>

        {/* Top View Toggle & Shuffle Control */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {activeMainTab === 'videos' && (
            <button
              type="button"
              onClick={handleShuffleVideos}
              disabled={isShuffling}
              className={`px-3.5 py-2.5 rounded-2xl text-xs sm:text-sm font-bold border transition flex items-center gap-2 cursor-pointer shadow-xs ${
                isDark
                  ? 'bg-white/5 border-white/15 text-rose-300 hover:bg-white/10'
                  : 'bg-white border-pink-200 text-[#A2143D] hover:bg-pink-50'
              } ${isShuffling ? 'opacity-60 cursor-wait' : ''}`}
              title="Load fresh randomized videos matching each topic"
            >
              <i className={`fas fa-shuffle text-xs ${isShuffling ? 'animate-spin' : ''}`} />
              <span>{isShuffling ? 'Shuffling...' : 'Shuffle Videos'}</span>
            </button>
          )}

          <div className={`p-1 rounded-2xl border flex items-center gap-1 ${
            isDark ? 'bg-black/40 border-white/10' : 'bg-pink-100/60 border-pink-200'
          }`}>
            <button
              type="button"
              onClick={() => setActiveMainTab('videos')}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition flex items-center gap-2 cursor-pointer ${
                activeMainTab === 'videos'
                  ? 'bg-[#E11D48] text-white shadow-md'
                  : (isDark ? 'text-slate-300 hover:text-white' : 'text-gray-700 hover:text-rose-600')
              }`}
            >
              <i className="fas fa-play" />
              <span>Video Masterclasses</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveMainTab('courses')}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition flex items-center gap-2 cursor-pointer ${
                activeMainTab === 'courses'
                  ? 'bg-[#A2143D] text-white shadow-md'
                  : (isDark ? 'text-slate-300 hover:text-white' : 'text-gray-700 hover:text-rose-600')
              }`}
            >
              <i className="fas fa-graduation-cap" />
              <span>Curated Courses ({normalizedCourses.length})</span>
            </button>
          </div>
        </div>
      </div>

      {/* ========================================================
          TAB 1: VIDEO MASTERCLASSES (INSTANT SAME-PAGE INLINE PLAYER)
          ======================================================== */}
      {activeMainTab === 'videos' && (
        <div className="mt-6 space-y-6 relative z-10 animate-fade-in">
          {/* Category Pills */}
          <div className="flex flex-wrap gap-2">
            {videoCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setActiveVideoCat(cat.id);
                  setInlinePlayingId(null);
                }}
                className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold border interactive-pill flex items-center gap-2 cursor-pointer ${
                  activeVideoCat === cat.id
                    ? 'bg-[#E11D48] text-white border-[#E11D48] shadow-md'
                    : (isDark ? 'bg-white/5 border-white/10 text-rose-100 hover:bg-white/10' : 'bg-white border-pink-200 text-[#2E0F1D] hover:bg-pink-50')
                }`}
              >
                <i className={cat.icon} />
                <span>{cat.title}</span>
                <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                  activeVideoCat === cat.id
                    ? 'bg-white/20 text-white'
                    : (isDark ? 'bg-white/10 text-rose-200' : 'bg-pink-100 text-[#B01B44]')
                }`}>
                  {cat.items.length}
                </span>
              </button>
            ))}
          </div>

          {/* Videos Grid with Instant In-Page Playback */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {activeVideosList.map((v, idx) => {
              const videoUniqueId = `${activeVideoCat}-${v.id}-${idx}`;
              const isPlayingHere = inlinePlayingId === videoUniqueId;
              const thumbUrl = getYoutubeThumbnail(v.id);

              return (
                <div
                  key={videoUniqueId}
                  className={`rounded-2xl border overflow-hidden surface-card group flex flex-col justify-between transition-[transform,background-color,border-color,color,box-shadow,opacity] duration-200 ease-ui-out ${
                    isPlayingHere
                      ? 'border-rose-500 shadow-2xl ring-2 ring-rose-500/40 bg-black'
                      : isDark
                        ? 'bg-[#21121C]/85 border-rose-900/45 surface-hover'
                        : 'bg-white border-pink-200/90 surface-hover'
                  }`}
                >
                  {/* Video Screen: Plays directly inside this card! */}
                  {isPlayingHere ? (
                    <div className="relative aspect-video bg-black w-full overflow-hidden">
                      <iframe
                        src={getYoutubeEmbed(v.id)}
                        title={v.title}
                        className="w-full h-full border-0"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                      <div className="absolute top-2 right-2 flex items-center gap-1.5 z-20">
                        <button
                          type="button"
                          onClick={() => setPlayingVideo(v)}
                          className="px-2 py-1 rounded-md bg-black/80 hover:bg-black text-white text-[10px] font-bold shadow-md cursor-pointer flex items-center gap-1"
                          title="View Fullscreen"
                        >
                          <i className="fas fa-expand text-[9px]" />
                          <span>Fullscreen</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setInlinePlayingId(null)}
                          className="px-2 py-1 rounded-md bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-bold shadow-md cursor-pointer flex items-center gap-1"
                          title="Close Video"
                        >
                          <span>✕ Close</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div
                      onClick={() => setInlinePlayingId(videoUniqueId)}
                      className="relative aspect-video bg-[#170D14] overflow-hidden cursor-pointer select-none"
                    >
                      <img
                        src={thumbUrl}
                        alt={v.title}
                        onError={(e) => {
                          e.target.onerror = null;
                          e.target.src = `https://img.youtube.com/vi/${v.id}/mqdefault.jpg`;
                        }}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200 ease-ui-out"
                        loading="lazy"
                      />
                      <div className="absolute inset-0 bg-black/35 group-hover:bg-black/15 transition-colors duration-150 flex items-center justify-center">
                        <div className="w-12 h-12 rounded-full bg-red-600 text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform duration-200 ease-ui-out">
                          <i className="fas fa-play text-sm ml-0.5" />
                        </div>
                      </div>
                      <div className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-md bg-black/75 text-white text-[10px] font-bold tracking-wider flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                        <span>INSTANT PLAY</span>
                      </div>
                    </div>
                  )}

                  {/* Video Meta & Actions */}
                  <div className="p-4 flex flex-col justify-between flex-1 space-y-3">
                    <h4 className={`text-xs sm:text-sm font-bold font-poppins line-clamp-2 transition-colors ${
                      isPlayingHere ? 'text-white' : 'group-hover:text-rose-500'
                    }`}>
                      {v.title.replace(/\[Free\]/i, '').trim()}
                    </h4>

                    <div className="flex items-center gap-2 pt-2 border-t border-black/5 dark:border-white/10">
                      <button
                        type="button"
                        onClick={() => setInlinePlayingId(isPlayingHere ? null : videoUniqueId)}
                        className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-xs cursor-pointer ${
                          isPlayingHere
                            ? 'bg-gray-800 hover:bg-gray-900 text-white border border-white/20'
                            : 'bg-[#E11D48] hover:bg-[#BE185D] text-white'
                        }`}
                      >
                        <i className={`fas ${isPlayingHere ? 'fa-pause' : 'fa-play'} text-[10px]`} />
                        <span>{isPlayingHere ? 'Stop Playing' : '▶ Play on this Page'}</span>
                      </button>

                      <a
                        href={v.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`py-2 px-3 rounded-xl text-xs font-bold border transition flex items-center gap-1 cursor-pointer ${
                          isDark || isPlayingHere
                            ? 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                            : 'bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100'
                        }`}
                        title="Open on YouTube website"
                      >
                        <i className="fab fa-youtube text-red-500 text-xs" />
                        <span>↗</span>
                      </a>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ========================================================
          TAB 2: CURATED COURSES
          ======================================================== */}
      {activeMainTab === 'courses' && (
        <div className="mt-6 space-y-6 relative z-10 animate-fade-in">
          {/* Sub Filters */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setCourseFilter('all')}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                  courseFilter === 'all'
                    ? 'bg-[#A2143D] text-white border-[#A2143D] shadow-xs'
                    : (isDark ? 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10' : 'bg-white border-pink-200 text-gray-700 hover:bg-pink-50')
                }`}
              >
                All Courses ({normalizedCourses.length})
              </button>

              {gapCoursesCount > 0 && (
                <button
                  type="button"
                  onClick={() => setCourseFilter('gaps')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer flex items-center gap-1.5 ${
                    courseFilter === 'gaps'
                      ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                      : 'bg-rose-50 border-rose-200 text-rose-700 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-300 hover:bg-rose-100'
                  }`}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-ping" />
                  <span>Targeted Skill Gaps ({gapCoursesCount})</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setCourseFilter('free')}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                  courseFilter === 'free'
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                    : (isDark ? 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10' : 'bg-white border-pink-200 text-gray-700 hover:bg-pink-50')
                }`}
              >
                Free Bootcamps
              </button>

              <button
                type="button"
                onClick={() => setCourseFilter('cert')}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                  courseFilter === 'cert'
                    ? 'bg-purple-600 text-white border-purple-600 shadow-xs'
                    : (isDark ? 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10' : 'bg-white border-pink-200 text-gray-700 hover:bg-pink-50')
                }`}
              >
                Certifications
              </button>
            </div>

            <span className={`text-xs font-semibold ${isDark ? 'text-rose-200/85' : 'text-[#5E3A4A]'}`}>
              Showing {filteredCourses.length} verified pathways
            </span>
          </div>

          {/* Courses Grid */}
          {filteredCourses.length === 0 ? (
            <div className={`p-8 text-center rounded-2xl border surface-card ${isDark ? 'border-rose-900/45 bg-[#170D14]' : 'border-pink-200 bg-white'}`}>
              <i className={`fas fa-graduation-cap text-3xl mb-2 ${isDark ? 'text-rose-300' : 'text-[#9E1438]'}`} />
              <p className="text-sm font-semibold">No courses match this filter.</p>
              <button
                type="button"
                onClick={() => setCourseFilter('all')}
                className="mt-2 text-xs text-rose-500 underline font-medium cursor-pointer"
              >
                Reset filter to view all courses
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredCourses.map((c, idx) => (
                <div
                  key={`${c.title}-${idx}`}
                  className={`rounded-2xl border p-5 flex flex-col justify-between surface-card surface-hover ${
                    isDark ? 'bg-[#21121C]/75 border-rose-900/45' : 'bg-white border-pink-200/90'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border flex items-center gap-1 ${c.platform.bg}`}>
                        <i className={c.platform.icon} />
                        <span>{c.platform.name}</span>
                      </span>

                      {c.isFree ? (
                        <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                          FREE
                        </span>
                      ) : (
                        <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-purple-500/10 text-purple-500 border border-purple-500/20">
                          CERTIFICATE
                        </span>
                      )}
                    </div>

                    <h4 className="text-xs sm:text-sm font-bold font-poppins line-clamp-2">
                      {c.title.replace(/\[Free\]/i, '').trim()}
                    </h4>

                    {c.mappedSkill && (
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-rose-500 bg-rose-500/10 px-2.5 py-1 rounded-lg border border-rose-500/20">
                        <i className="fas fa-bullseye text-[10px]" />
                        <span>Fills Gap: {c.mappedSkill}</span>
                      </div>
                    )}
                  </div>

                  <div className="pt-4 mt-4 border-t border-black/5 dark:border-white/10 flex items-center gap-2">
                    {c.isYoutube && (
                      <button
                        type="button"
                        onClick={() => {
                          setPlayingVideo({ title: c.title, url: c.url, id: c.ytId });
                        }}
                        className="flex-1 py-2 px-3 rounded-xl text-xs font-bold bg-[#E11D48] hover:bg-[#BE185D] text-white transition flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
                      >
                        <i className="fas fa-play text-[10px]" />
                        <span>Watch Now</span>
                      </button>
                    )}

                    <a
                      href={c.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`py-2 px-3.5 rounded-xl text-xs font-bold border transition flex items-center justify-center gap-1.5 cursor-pointer ${
                        c.isYoutube
                          ? (isDark ? 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10' : 'bg-gray-50 border-gray-200 text-gray-700 hover:bg-gray-100')
                          : 'flex-1 bg-[#A2143D] hover:bg-[#8D0F33] text-white border-transparent shadow-xs'
                      }`}
                    >
                      <span>{c.isYoutube ? 'Open Link' : 'Start Course'}</span>
                      <i className="fas fa-arrow-up-right-from-square text-[10px]" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ========================================================
          OPTIONAL FULLSCREEN OVERLAY MODAL (When user clicks 'Fullscreen' or YouTube course 'Watch Now')
          ======================================================== */}
      {playingVideo && (
        <div className="fixed inset-0 z-[9999] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
          <div className={`w-full max-w-4xl rounded-3xl overflow-hidden border shadow-2xl relative ${
            isDark ? 'bg-[#170D14] border-white/20 text-white' : 'bg-white border-pink-200 text-[#2E0F1D]'
          }`}>
            <div className="flex items-center justify-between px-6 py-4 border-b border-black/10 dark:border-white/10">
              <div className="flex items-center gap-2.5 pr-4">
                <i className="fab fa-youtube text-red-500 text-lg" />
                <h3 className="text-sm sm:text-base font-bold font-poppins truncate max-w-md sm:max-w-lg">
                  {playingVideo.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPlayingVideo(null)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-gray-500 hover:text-white hover:bg-rose-600 transition cursor-pointer"
              >
                <i className="fas fa-times text-sm" />
              </button>
            </div>

            <div className="relative aspect-video bg-black w-full">
              <iframe
                src={getYoutubeEmbed(playingVideo.id || playingVideo.url)}
                title={playingVideo.title}
                className="w-full h-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>

            <div className="flex items-center justify-between px-6 py-3.5 text-xs border-t border-black/10 dark:border-white/10">
              <span className="text-gray-500 dark:text-slate-400">
                Playing in Smart AI Resume Analyzer High-Definition Player
              </span>
              <a
                href={playingVideo.url}
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold text-rose-500 hover:underline flex items-center gap-1"
              >
                <span>Open in YouTube</span>
                <i className="fas fa-arrow-up-right-from-square text-[10px]" />
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
