import { useState, useEffect } from 'react';
import { apiClient } from '../api/client';
import { API_ENDPOINTS } from '../api/endpoints';

let _cachedCategories = null;
let _inflightPromise = null;

export const DEFAULT_JOB_ROLES = {
  "Software Development and Engineering": {
    "Frontend Developer": {
      required_skills: ["HTML", "CSS", "JavaScript", "React", "Angular", "Vue.js", "UI/UX", "Responsive Design"],
      description: "Create user interfaces and implement visual elements",
    },
    "Backend Developer": {
      required_skills: ["Python", "Java", "Node.js", "SQL", "APIs", "Django", "Flask", "Database Design"],
      description: "Build server-side logic and databases",
    },
    "Full Stack Developer": {
      required_skills: ["Frontend Tech", "Backend Tech", "Databases", "DevOps", "System Design", "APIs"],
      description: "Handle both client and server-side development",
    },
    "Mobile App Developer": {
      required_skills: ["Swift", "Kotlin", "React Native", "Flutter", "Mobile UI/UX", "App Store Deployment"],
      description: "Develop mobile applications for iOS and Android platforms",
    },
    "Game Developer": {
      required_skills: ["Unity", "Unreal Engine", "C++", "C#", "3D Graphics", "Game Physics"],
      description: "Create engaging and interactive games",
    },
  },
  "Data Science and Analytics": {
    "Data Scientist": {
      required_skills: ["Python", "R", "Machine Learning", "Statistics", "SQL", "Deep Learning"],
      description: "Analyze complex data sets to find patterns",
    },
    "Data Analyst": {
      required_skills: ["SQL", "Excel", "Python", "Data Visualization", "Statistics"],
      description: "Collect and analyze data to help make business decisions",
    },
  },
  "Cloud Computing and DevOps": {
    "DevOps Engineer": {
      required_skills: ["CI/CD", "Docker", "Kubernetes", "Linux", "AWS", "Terraform"],
      description: "Bridge development and operations to improve deployment speed and reliability",
    },
    "Cloud Architect": {
      required_skills: ["AWS", "Azure", "GCP", "Cloud Security", "System Architecture"],
      description: "Design and oversee cloud computing strategy and architecture",
    },
  },
  "Cybersecurity": {
    "Security Analyst": {
      required_skills: ["Network Security", "SIEM", "Incident Response", "Vulnerability Assessment", "Firewalls"],
      description: "Monitor and protect computer systems and networks from threats",
    },
    "Penetration Tester": {
      required_skills: ["Ethical Hacking", "Kali Linux", "Metasploit", "Burp Suite", "Web Security"],
      description: "Test systems and applications to find and fix security vulnerabilities",
    },
  },
  "UI/UX Design": {
    "UI/UX Designer": {
      required_skills: ["Figma", "Adobe XD", "Wireframing", "Prototyping", "User Research", "Design Systems"],
      description: "Design user-friendly interfaces and engaging experiences",
    },
  },
  "Project Management": {
    "Project Manager": {
      required_skills: ["Agile", "Scrum", "Jira", "Risk Management", "Budgeting", "Stakeholder Communication"],
      description: "Plan, execute, and deliver projects on schedule and within budget",
    },
  },
};

function flattenRoles(categories) {
  const flat = [];
  Object.values(categories || {}).forEach((catObj) => {
    Object.keys(catObj || {}).forEach((roleName) => {
      if (!flat.includes(roleName)) flat.push(roleName);
    });
  });
  return flat;
}

/**
 * Shared cached hook for /api/job-roles/ so multiple pages never re-fetch
 * or duplicate role-flattening boilerplate.
 */
export function useJobRoles(initialCategories = DEFAULT_JOB_ROLES) {
  const [categories, setCategories] = useState(() => _cachedCategories || initialCategories);
  const [loading, setLoading] = useState(!_cachedCategories);

  useEffect(() => {
    let active = true;
    if (_cachedCategories) {
      setCategories(_cachedCategories);
      setLoading(false);
      return () => {
        active = false;
      };
    }

    if (!_inflightPromise) {
      _inflightPromise = apiClient(API_ENDPOINTS.JOB_ROLES)
        .then((res) => {
          if (res?.categories && Object.keys(res.categories).length > 0) {
            _cachedCategories = res.categories;
          }
          return _cachedCategories;
        })
        .catch(() => null)
        .finally(() => {
          _inflightPromise = null;
        });
    }

    _inflightPromise.then((cats) => {
      if (!active) return;
      if (cats) setCategories(cats);
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, []);

  return {
    categories,
    flatRoles: flattenRoles(categories),
    loading,
  };
}
