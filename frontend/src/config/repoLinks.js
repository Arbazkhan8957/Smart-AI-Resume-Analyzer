export const REPO_RECOMMENDATIONS = [
  {
    category: 'Hacking Resources',
    links: [
      { name: 'TryHackMe Free Rooms', repo: 'tryhackme-free-rooms', url: 'https://github.com/Hunterdii/tryhackme-free-rooms' },
      { name: 'Awesome Hacking', repo: 'Awesome-Hacking', url: 'https://github.com/Hunterdii/Awesome-Hacking' },
    ]
  },
  {
    category: 'Programming Languages',
    links: [
      { name: 'Awesome Java', repo: 'Awesome-Java', url: 'https://github.com/Hunterdii/Awesome-Java' },
      { name: '30 Days Of Rust', repo: '30-Days-Of-Rust', url: 'https://github.com/Hunterdii/30-Days-Of-Rust' },
    ]
  },
  {
    category: 'Data Structures & Algorithms',
    links: [
      { name: 'GeeksforGeeks POTD', repo: 'GeeksforGeeks-POTD', url: 'https://github.com/Hunterdii/GeeksforGeeks-POTD' },
      { name: 'Leetcode POTD', repo: 'Leetcode-POTD', url: 'https://github.com/Hunterdii/Leetcode-POTD' },
    ]
  },
  {
    category: 'AI/ML Projects',
    links: [
      { name: 'AI Nexus', repo: 'AI-Nexus', url: 'https://github.com/Hunterdii/AI-Nexus' },
    ]
  }
];

export const PAGE_TOAST_REPOS = {
  '/': { name: 'AI-Nexus(AI/ML)', url: 'https://github.com/Hunterdii/AI-Nexus' },
  '/analyzer': { name: 'Awesome Java', url: 'https://github.com/Hunterdii/Awesome-Java' },
  '/builder': { name: '30-Days-Of-Rust', url: 'https://github.com/Hunterdii/30-Days-Of-Rust' },
  '/dashboard': { name: 'Awesome Hacking', url: 'https://github.com/Hunterdii/Awesome-Hacking' },
  '/jobs': { name: 'GeeksforGeeks-POTD', url: 'https://github.com/Hunterdii/GeeksforGeeks-POTD' },
  '/feedback': { name: 'TryHackMe Free Rooms', url: 'https://github.com/Hunterdii/tryhackme-free-rooms' },
  '/about': { name: 'Iriswise', url: 'https://github.com/Hunterdii/Iriswise' },
};

export const REPO_LINKS = {
  home: PAGE_TOAST_REPOS['/'],
  analyzer: PAGE_TOAST_REPOS['/analyzer'],
  builder: PAGE_TOAST_REPOS['/builder'],
  dashboard: PAGE_TOAST_REPOS['/dashboard'],
  jobSearch: PAGE_TOAST_REPOS['/jobs'],
  feedback: PAGE_TOAST_REPOS['/feedback'],
  about: PAGE_TOAST_REPOS['/about'],
};
