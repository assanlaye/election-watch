const POSITION_RANK: Record<string, number> = {
  President: 1,
  Presidents: 1,
  "Vice President": 2,
  "Vice Presidents": 2,
  "Vice-President": 2,
  "Education & Research Minister": 3,
  "Finance Minister": 4,
  "Welfare & Culture Minister": 5,
  "Information & Communications Minister": 6,
  "Information & Communications Ministers": 6,
  "Gender & Health": 7,
  "Gender & Health Minister": 7,
  "Agriculture & Environment Minister": 8,
  "Auditor General": 9,
  "Technical & Logistics Minister": 10,
  "Technical & Logistic Minister": 10,
  "Sports Minister": 11,
};

export const getPositionRank = (position: string) =>
  POSITION_RANK[position] ?? 999;
