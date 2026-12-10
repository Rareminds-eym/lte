import { getSkillpassportUrl } from "@/shared/config";

/**
 * Where a learner with no active learning track at all is sent to establish one,
 * before anything in LTE (role readiness, course progress) can be computed for them.
 * `returnPath` carries them back to the exact LTE page they were trying to reach
 * (e.g. the specific course level from a SkillPassport "Start Course" deep link),
 * not just the generic dashboard, once they've picked a track post-assessment.
 */
export function buildAssessmentUrl(returnPath: string = "/my-courses"): string {
  const origin = window.location.origin;
  const skillUrl = getSkillpassportUrl();
  const redirectUri = encodeURIComponent(`${origin}${returnPath}`);
  return `${skillUrl}/learner/assessment/test?source=lte&target_app=lte&redirect_uri=${redirectUri}`;
}
