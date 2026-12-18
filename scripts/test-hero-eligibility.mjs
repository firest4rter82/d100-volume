// Regression (Honey Glow, Dec 8): a site homepage banner (yellow wordmark) with no ranker score was classified "unknown",
// entered the lifestyle pool as LIFE-01 and became the welcome-1 hero. Only lifestyle-classified photos may be lifestyle heroes.
import assert from 'node:assert/strict';
import { heroImageFor } from '../src/design/library/planner.js';

const banner = { id: 'LIFE-01', kind: 'unknown', url: 'https://app.example.com/a/img_banner' };
const packshot = { id: 'PRD-02-PH1', kind: 'packshot', url: 'https://cdn.example.com/glow-bar.png' };

// 1. The banner is not a lifestyle photo, even when it is the only candidate and the planner asked for it by id.
assert.equal(heroImageFor({ lifestyle: [banner, packshot] }, 'LIFE-01', new Set()), null, 'banner must not become the hero');

// 2. A genuine lifestyle photo is still used.
const life = { id: 'LIFE-02', kind: 'lifestyle', url: 'https://cdn.example.com/lifestyle.jpg' };
const picked = heroImageFor({ lifestyle: [banner, life] }, 'LIFE-01', new Set());
assert.equal(picked && picked.id, 'LIFE-02', 'a real lifestyle photo is used instead of the banner');

console.log('test-hero-eligibility: ok');
