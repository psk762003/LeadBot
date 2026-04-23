/**
 * Lead Quality Scorer
 * Scores leads 0–100 based on completeness, engagement, and relevance
 */

function scoreLeads(leads, keyword) {
  return leads.map(lead => {
    const { score, reasons } = calculateScore(lead, keyword);
    return {
      ...lead,
      qualityScore: score,
      qualityReasons: reasons
    };
  }).sort((a, b) => b.qualityScore - a.qualityScore);
}

function calculateScore(lead, keyword) {
  let score = 0;
  const reasons = [];
  const kw = keyword.toLowerCase();

  // ── Contact Information (high value) ──
  if (lead.email) {
    score += 25;
    reasons.push('Has email');
  }
  if (lead.phone) {
    score += 15;
    reasons.push('Has phone');
  }
  if (lead.website) {
    score += 10;
    reasons.push('Has website');
  }

  // ── Profile Completeness ──
  if (lead.displayName) { score += 5; }
  if (lead.bio && lead.bio.length > 20) {
    score += 5;
    reasons.push('Has bio');
  }
  if (lead.profileImage) {
    score += 3;
    reasons.push('Has profile image');
  }
  if (lead.location) {
    score += 3;
    reasons.push('Has location');
  }

  // ── Engagement Signals ──
  if (lead.followers) {
    if (lead.followers > 10000) { score += 10; reasons.push('High followers (10k+)'); }
    else if (lead.followers > 1000) { score += 7; reasons.push('Good followers (1k+)'); }
    else if (lead.followers > 100) { score += 4; reasons.push('Has followers'); }
  }

  if (lead.postLikes > 100) { score += 5; reasons.push('High post engagement'); }
  if (lead.isVerified) { score += 8; reasons.push('Verified account'); }

  // ── Keyword Relevance ──
  const captionRelevance = checkRelevance(lead.postCaption, kw);
  const bioRelevance = checkRelevance(lead.bio, kw);

  if (captionRelevance > 0) { score += captionRelevance * 5; reasons.push('Keyword in caption'); }
  if (bioRelevance > 0) { score += bioRelevance * 3; reasons.push('Keyword in bio'); }

  // ── Hashtag Presence ──
  if (lead.hashtags && lead.hashtags.length > 0) {
    const hasKeywordHashtag = lead.hashtags.some(h => h.toLowerCase().includes(kw.replace(/\s+/g, '')));
    if (hasKeywordHashtag) { score += 5; reasons.push('Exact keyword hashtag'); }
    score += Math.min(lead.hashtags.length, 5);
  }

  // ── Post Has Image ──
  if (lead.postImage) {
    score += 5;
    reasons.push('Has post image');
  }

  // ── Source Reliability ──
  const sourceBonus = { linkedin: 5, google: 3, instagram: 2, twitter: 1 };
  score += sourceBonus[lead.source] || 0;

  // Cap at 100
  score = Math.min(100, score);

  return { score, reasons };
}

function checkRelevance(text, keyword) {
  if (!text) return 0;
  const lower = text.toLowerCase();
  const words = keyword.split(/\s+/);
  const matches = words.filter(w => lower.includes(w)).length;
  return matches / words.length;
}

function getQualityLabel(score) {
  if (score >= 70) return { label: 'Hot', color: '#ef4444' };
  if (score >= 50) return { label: 'Warm', color: '#f97316' };
  if (score >= 30) return { label: 'Cool', color: '#3b82f6' };
  return { label: 'Cold', color: '#6b7280' };
}

module.exports = { scoreLeads, getQualityLabel };
