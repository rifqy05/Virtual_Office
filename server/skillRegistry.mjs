import fs from 'node:fs';
import path from 'node:path';
import { HQ_ROOT } from './catalog.mjs';

const SKILLS_ROOT = path.join(HQ_ROOT, 'skills');

const SKILL_GROUPS = [
  {
    domain: 'research',
    folder: 'research-selected',
    ownerEmployee: 'raka',
    divisionId: 'hq-strategy',
    label: 'Research & Verification (KalarisLabs MIT)',
    sourceRepo: 'https://github.com/KalarisLabs/research-agent-skills'
  },
  {
    domain: 'social',
    folder: 'social-media-selected',
    ownerEmployee: 'bima',
    divisionId: 'divisi-content-growth',
    label: 'Social Media Modular Skills (MIT)',
    sourceRepo: 'https://github.com/social-media-skills/skills'
  },
  {
    domain: 'security',
    folder: 'security-selected',
    ownerEmployee: 'fajar',
    secondaryEmployee: 'dimas',
    divisionId: 'divisi-cyber-security',
    label: 'Cyber SOC Blue & Red/AppSec (UnitOneAI MIT)',
    sourceRepo: 'https://github.com/UnitOneAI/SecuritySkills'
  },
  {
    domain: 'animation',
    folder: 'animation-realism-selected',
    ownerEmployee: 'tiara',
    divisionId: 'divisi-animasi-ai',
    label: '3D PBR Realism, Lighting & Cinematic Camera (MIT)',
    sourceRepo: 'https://github.com/CloudAI-X/threejs-skills'
  },
  {
    domain: 'engineering',
    folder: 'engineering-selected',
    ownerEmployee: 'kirana',
    secondaryEmployee: 'salsa',
    divisionId: 'divisi-engineering',
    label: 'Engineering Discipline & Anti-Slop UI (Superpowers + Hallmark MIT)',
    sourceRepo: 'https://github.com/obra/superpowers'
  }
];

function parseFrontmatterSummary(raw) {
  const lines = String(raw || '').split(/\r?\n/);
  let name = '';
  let description = '';
  if (lines[0]?.trim() === '---') {
    for (let i = 1; i < Math.min(lines.length, 30); i++) {
      if (lines[i].trim() === '---') break;
      const mName = lines[i].match(/^name:\s*(.+)$/i);
      const mDesc = lines[i].match(/^description:\s*(.+)$/i);
      if (mName) name = mName[1].trim().replace(/^["']|["']$/g, '');
      if (mDesc) description = mDesc[1].trim().replace(/^["']|["']$/g, '');
    }
  }
  const heading = lines.find((l) => l.startsWith('# '))?.replace(/^#\s+/, '').trim() || '';
  return { name: name || heading, description: description.slice(0, 220) };
}

/**
 * Lazy Skill Registry:
 * Lists skill metadata ONLY (tiny footprint); reads full SKILL.md content strictly on-demand!
 */
export function listCuratedSkills() {
  const groups = [];
  let totalSkills = 0;

  for (const g of SKILL_GROUPS) {
    const dir = path.join(SKILLS_ROOT, g.folder);
    const items = [];
    if (fs.existsSync(dir)) {
      const files = fs
        .readdirSync(dir)
        .filter((f) => f.endsWith('.md') && f !== 'NOTICE.md')
        .sort();
      for (const file of files) {
        const slug = file.replace(/\.md$/, '');
        const fullPath = path.join(dir, file);
        const stat = fs.statSync(fullPath);
        const head = fs.readFileSync(fullPath, 'utf8').slice(0, 1400);
        const meta = parseFrontmatterSummary(head);
        const assignedEmployee = g.domain === 'security'
          ? (slug.startsWith('red-') ? 'dimas' : 'fajar')
          : g.domain === 'engineering'
          ? (slug.includes('tdd') || slug.includes('hallmark') ? 'salsa' : 'kirana')
          : g.ownerEmployee;
        const teamTag = g.domain === 'security'
          ? (slug.startsWith('red-') ? 'Red Team / AppSec' : 'Blue Team SOC')
          : g.domain === 'engineering'
          ? (slug.includes('hallmark') ? 'UI Anti-Slop & QA' : 'Core Engineering')
          : g.domain;

        items.push({
          slug,
          domain: g.domain,
          teamTag,
          assignedEmployee,
          title: meta.name || slug,
          description: meta.description || 'Modular MIT skill loaded lazily on demand.',
          sizeKB: Number((stat.size / 1024).toFixed(1)),
          path: fullPath
        });
        totalSkills++;
      }
    }
    groups.push({ ...g, count: items.length, skills: items });
  }

  return {
    skillsRoot: SKILLS_ROOT,
    totalCuratedSkills: totalSkills,
    opuscarInstalled: fs.existsSync(path.join(SKILLS_ROOT, 'lemo-opuscar', 'DIRECTOR.md')),
    groups
  };
}

/**
 * Lazy-load exact single skill content on demand (never dumps all skills into RAM or prompt context).
 */
export function loadSkillContent(domain, slug) {
  const group = SKILL_GROUPS.find((g) => g.domain === domain);
  if (!group) return null;
  const safeSlug = String(slug || '').replace(/[^a-z0-9-_]/gi, '');
  const fullPath = path.join(SKILLS_ROOT, group.folder, `${safeSlug}.md`);
  if (!fs.existsSync(fullPath)) return null;
  const raw = fs.readFileSync(fullPath, 'utf8');
  return {
    domain,
    slug: safeSlug,
    path: fullPath,
    sizeKB: Number((Buffer.byteLength(raw, 'utf8') / 1024).toFixed(1)),
    content: raw
  };
}

/**
 * Security Action Risk Gate (Charter V2 §8 & §11):
 * High-risk / active security tasks ALWAYS require explicit Human Approval (WAITING_APPROVAL).
 */
export function classifySecurityOperation({ actionType = 'passive_review', target = '', authorized = false }) {
  const act = String(actionType || '').toLowerCase();
  const highRisk = /exploit|active_scan|pentest|brute|inject|fuzz|destructive|firewall_modify|containment_block/.test(act);
  if (highRisk) {
    return {
      riskLevel: 'HIGH',
      requiresHumanApproval: true,
      autoExecuteAllowed: false,
      reason: authorized
        ? 'Operasi keamanan aktif/berisiko tinggi wajib persetujuan manusia eksplisit di antrean Butuh Lu.'
        : 'DIBLOKIR: Membutuhkan bukti izin eksplisit (authorized scope) + persetujuan manusia.'
    };
  }
  return {
    riskLevel: 'LOW',
    requiresHumanApproval: false,
    autoExecuteAllowed: true,
    reason: 'Analisis defensif pasif / code review / threat intel aman dijalankan otomatis.'
  };
}
