import type React from "react";
import { useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useLearningPath } from "@/entities/active-learning-path";
import {
  LTE_STAGE_SEQUENCE,
  normalizeLteStageName,
  useActiveCourse,
  useCourses,
  useLevelDetails,
  useStartLevelProgress,
} from "@/entities/course";
import { useAuthStore } from "@/entities/session";
import { buildAssessmentUrl } from "@/features/start-assessment";
import {
  LevelHeroBanner,
  LevelModuleList,
  LevelProblemStatement,
  LevelStatsBar,
} from "@/widgets/level-modules";
import { LevelModulesSkeleton } from "./LevelModulesSkeleton";

const getResumeStage = (completedStages: string[] | undefined, progressPercentage = 0) => {
  if (progressPercentage >= 100) return "engage";

  const completedStageSet = new Set((completedStages ?? []).map(normalizeLteStageName));
  return LTE_STAGE_SEQUENCE.find((stage) => !completedStageSet.has(stage)) ?? "engage";
};

export const LevelModulesPage: React.FC = () => {
  const navigate = useNavigate();
  const { capabilitySlug, levelId } = useParams<{
    capabilitySlug?: string;
    levelId?: string;
  }>();

  const userId = useAuthStore((s) => s.user?.id);
  const { data: courses } = useCourses(userId);

  // Find active course from user's course list to get totalLevels & targetLevel
  const activeCourse = useActiveCourse(courses, capabilitySlug);

  const resolvedCode = activeCourse?.capabilityCode ?? capabilitySlug;

  const { data: levelData, isLoading, error } = useLevelDetails(levelId, resolvedCode);
  const { mutate: startLevel } = useStartLevelProgress();

  const needsAssessment = useLearningPath((s) => s.needsAssessment);
  const activeLearningPathLoading = useLearningPath((s) => s.activeLearningPathLoading);

  // A learner with no active learning path at all (never taken the assessment, or no
  // track chosen yet) cannot have course progress tracked here - role readiness and
  // level progress both require one. Send them to establish a track first, then
  // bring them straight back to this exact course level, instead of letting progress
  // calls fail with a raw "no active learning path" error.
  useEffect(() => {
    if (!activeLearningPathLoading && needsAssessment) {
      window.location.href = buildAssessmentUrl(window.location.pathname);
    }
  }, [activeLearningPathLoading, needsAssessment]);

  useEffect(() => {
    if (levelId && !activeLearningPathLoading && !needsAssessment) {
      startLevel(levelId);
    }
  }, [levelId, startLevel, activeLearningPathLoading, needsAssessment]);

  useEffect(() => {
    if (
      activeCourse?.slug &&
      activeCourse.slug.length > 0 &&
      decodeURIComponent(capabilitySlug || "") !== activeCourse.slug &&
      levelId
    ) {
      navigate(
        `/courses/${encodeURIComponent(activeCourse.slug)}/levels/${encodeURIComponent(levelId)}`,
        { replace: true },
      );
    }
  }, [activeCourse, capabilitySlug, levelId, navigate]);

  if (isLoading || activeLearningPathLoading || needsAssessment) {
    return <LevelModulesSkeleton />;
  }

  const handleBackToCourses = () => {
    navigate("/my-courses");
  };

  if (error || !levelData) {
    return (
      <div className="flex h-full min-h-[60vh] w-full items-center justify-center p-4">
        <div className="bg-white p-6 md:p-8 rounded-2xl shadow-xs border border-slate-200 text-center max-w-md w-full">
          <h3 className="text-base md:text-lg font-bold text-slate-900 mb-2">
            Course Content Not Available
          </h3>
          <p className="text-xs text-slate-500 mb-6 leading-relaxed">
            This course content is not available right now. Please go back to your courses and try
            again.
          </p>
          <button
            type="button"
            onClick={handleBackToCourses}
            className="px-5 py-2.5 bg-brand-600 hover:bg-brand-700 text-white font-semibold text-xs rounded-xl shadow-xs transition-colors cursor-pointer"
          >
            Back to Courses
          </button>
        </div>
      </div>
    );
  }

  const title = levelData.title;
  const description = levelData.description;
  const problemTitle = levelData.levelProblemStatement.title;
  const problemDescription = levelData.levelProblemStatement.description;
  const modulesList = levelData.modules || [];
  const totalCount = modulesList.length;

  // Calculate per-module duration
  const durationPerModule =
    levelData.durationMinutes && totalCount > 0
      ? Math.ceil(levelData.durationMinutes / totalCount)
      : 0;

  // Hero banner progress: based on user module progress from API
  const completedModulesCount = modulesList.filter((m) => m.progressPercentage === 100).length;
  const activeCount = modulesList.filter((m) => {
    const progress = m.progressPercentage ?? 0;
    return progress > 0 && progress < 100;
  }).length;
  const availableCount = modulesList.filter((m) => (m.progressPercentage ?? 0) === 0).length;
  const calculatedProgress =
    totalCount > 0 ? Math.round((completedModulesCount / totalCount) * 100) : 0;

  // Level badge from DB data only
  const levelBadge =
    levelData.levelNo && (levelData.levelLabel || levelData.difficultyLevel)
      ? `LEVEL ${levelData.levelNo} · ${(levelData.levelLabel || levelData.difficultyLevel).toUpperCase()}`
      : undefined;

  // Next up: active module (in progress), or first available, or last completed
  const nextUpModule =
    modulesList.find((m) => {
      const progress = m.progressPercentage ?? 0;
      return progress > 0 && progress < 100;
    }) ??
    modulesList.find((m) => (m.progressPercentage ?? 0) === 0) ??
    modulesList[modulesList.length - 1];
  const nextUpTitle = nextUpModule
    ? `Module ${nextUpModule.moduleNo} · ${nextUpModule.title}`
    : undefined;
  const hasStartedLearning = completedModulesCount > 0 || activeCount > 0;
  const learningCtaLabel = hasStartedLearning ? "Continue Learning" : "Start Learning";

  const handleContinueLearning = () => {
    if (levelId && nextUpModule) {
      const resumeStage = getResumeStage(
        nextUpModule.completedStages,
        nextUpModule.progressPercentage,
      );
      navigate(
        `/my-courses/${encodeURIComponent(levelId)}/modules/${nextUpModule.moduleNo}?stage=${resumeStage}`,
      );
    }
  };

  // Duration from DB
  const totalDuration = levelData.durationMinutes
    ? `${Math.round(levelData.durationMinutes / 60)} hrs`
    : undefined;

  // Reuse the resolved activeCourse from top to get totalLevels & targetLevel
  const dynamicTotalLevels = activeCourse?.totalLevels ?? 0;
  const dynamicTargetLevel = activeCourse?.targetLevel;
  const currentUserLevel = activeCourse?.currentLevel ?? 0;

  return (
    <div className="-mx-4 md:-mx-6 -mt-4 md:-mt-6 pb-12">
      {/* Level Hero Banner */}
      <LevelHeroBanner
        capabilitySlug={levelData.capabilitySlug || capabilitySlug || ""}
        capabilityName={undefined}
        levelBadge={levelBadge}
        title={title}
        description={description}
        overallProgress={calculatedProgress}
        doneCount={completedModulesCount}
        activeCount={activeCount}
        availableCount={availableCount}
        learningCtaLabel={learningCtaLabel}
        nextUpTitle={nextUpTitle}
        onContinueLearning={handleContinueLearning}
      />

      <div className="px-4 md:px-6">
        {/* Floating Level Meta Stats Bar inside padded container */}
        <div className="-mt-8 relative z-20">
          <LevelStatsBar
            totalDuration={totalDuration}
            modulesCount={totalCount}
            artifactsCount={levelData.artifactsCount}
            hasCertificate={true}
            currentLevelNo={currentUserLevel}
            totalLevelsNo={dynamicTotalLevels}
            targetLevel={dynamicTargetLevel}
          />
        </div>

        {/* Problem Statement Section */}
        <div className="mt-8 md:mt-10">
          <LevelProblemStatement
            title={problemTitle}
            description={problemDescription}
            completedModules={completedModulesCount}
            totalModules={totalCount}
          />
        </div>

        {/* Course Modules List Section */}
        <LevelModuleList
          modules={modulesList}
          levelId={levelId}
          moduleDurationMinutes={durationPerModule}
          onSelectModule={(moduleNo, stageName) => {
            if (levelId) {
              navigate(
                `/my-courses/${encodeURIComponent(levelId)}/modules/${moduleNo}?stage=${stageName}`,
              );
            }
          }}
        />
      </div>
    </div>
  );
};
