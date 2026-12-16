import fs from "fs";
import path from "path";

const root = path.resolve(import.meta.dirname, "../..");

const backendFiles = [
  "backend/src/components/ui/basic-data-table.tsx",
  "backend/src/components/ui/select.tsx",
  "backend/src/components/ui/menubar.tsx",
  "backend/src/components/ui/dropdown-menu.tsx",
  "backend/src/components/ui/context-menu.tsx",
  "backend/src/components/ui/sidebar.tsx",
  "backend/src/components/ui/resizable.tsx",
  "backend/src/components/ui/input-otp.tsx",
  "backend/src/components/ui/radio-group.tsx",
  "backend/src/components/ui/searchable-select.tsx",
  "backend/src/components/ui/datetime-field.tsx",
  "backend/src/components/ui/floating-field.tsx",
  "backend/src/components/ui/pill-arrow-button.tsx",
  "backend/src/components/ui/file-dropzone.tsx",
  "backend/src/components/ui/wheel-pagination.tsx",
  "backend/src/components/ui/toast.tsx",
  "backend/src/components/ui/sheet.tsx",
  "backend/src/components/ui/pagination.tsx",
  "backend/src/components/ui/dialog.tsx",
  "backend/src/components/ui/command.tsx",
  "backend/src/components/ui/checkbox.tsx",
  "backend/src/components/ui/carousel.tsx",
  "backend/src/components/ui/calendar.tsx",
  "backend/src/components/ui/breadcrumb.tsx",
  "backend/src/components/ui/accordion.tsx",
  "backend/src/components/ui/navigation-menu.tsx",
  "backend/src/components/icons.tsx",
  "backend/src/components/icons/AdminNavIcons.tsx",
  "backend/src/app/admin/elections/page.tsx",
  "backend/src/app/admin/candidates/page.tsx",
  "backend/src/app/admin/announcements/page.tsx",
  "backend/src/app/admin/audit/page.tsx",
  "backend/src/app/admin/results/page.tsx",
  "backend/src/marble-admin/admin/AdminAuthScreen.tsx",
  "backend/src/marble-admin/admin/UserManagementSection.tsx",
  "backend/src/marble-admin/Admin.tsx",
];

const appFiles = [
  "app/src/components/BottomNav.tsx",
  "app/src/components/VoteCandidateCard.tsx",
  "app/src/components/UserProfileButton.tsx",
  "app/src/components/SelectField.tsx",
  "app/src/components/PillArrowButton.tsx",
  "app/src/components/AppMenu.tsx",
  "app/src/components/AppHeader.tsx",
  "app/src/components/PageHeader.tsx",
  "app/src/app/(tabs)/home.tsx",
  "app/src/app/(tabs)/results.tsx",
  "app/src/app/(tabs)/parties/index.tsx",
  "app/src/app/(tabs)/parties/[id].tsx",
  "app/src/app/(tabs)/faq.tsx",
  "app/src/app/(tabs)/about.tsx",
  "app/src/app/(tabs)/announcements.tsx",
  "app/src/app/(tabs)/candidates/[id]/index.tsx",
  "app/src/app/vote/ballot.tsx",
  "app/src/app/vote/index.tsx",
  "app/src/app/vote/program.tsx",
  "app/src/app/onboarding.tsx",
];

const THICK = [
  /strokeWidth=\{2\.75\}/g,
  /strokeWidth=\{2\.5\}/g,
  /strokeWidth=\{2\.4\}/g,
  /strokeWidth=\{2\.25\}/g,
  /strokeWidth=\{2\.2\}/g,
  /strokeWidth=\{2\.1\}/g,
  /strokeWidth=\{2\}/g,
  /strokeWidth=\{1\.9\}/g,
  /strokeWidth=\{1\.75\}/g,
  /strokeWidth=\{1\.5\}/g,
  /strokeWidth="2"/g,
  /strokeWidth="1\.9"/g,
  /strokeWidth="1\.75"/g,
  /strokeWidth="1\.5"/g,
];

function ensureImport(text, importPath, symbol = "ICON_STROKE") {
  if (text.includes(`from "${importPath}"`)) {
    if (!text.includes(symbol)) {
      return text.replace(
        new RegExp(`(import \\{)([^}]*)(\\} from "${importPath.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}")`),
        (_, a, mid, c) => {
          const parts = mid
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean);
          if (!parts.includes(symbol)) parts.push(symbol);
          return `${a} ${parts.join(", ")} ${c}`;
        },
      );
    }
    return text;
  }
  // Prefer after first import block
  const m = text.match(/^import .+$/m);
  if (!m) {
    return `import { ${symbol} } from "${importPath}";\n${text}`;
  }
  const idx = text.indexOf(m[0]) + m[0].length;
  return (
    text.slice(0, idx) +
    `\nimport { ${symbol} } from "${importPath}";` +
    text.slice(idx)
  );
}

function fixFile(rel, importPath) {
  const abs = path.join(root, rel);
  if (!fs.existsSync(abs)) {
    console.log("skip missing", rel);
    return;
  }
  let text = fs.readFileSync(abs, "utf8");
  const before = text;

  // Active ternary patterns in BottomNav etc.
  text = text.replace(
    /strokeWidth=\{active \? 2\.4 : 2\}/g,
    "strokeWidth={active ? ICON_STROKE_ACTIVE : ICON_STROKE}",
  );
  text = text.replace(
    /strokeWidth=\{active \? ICON_STROKE_ACTIVE : ICON_STROKE\}/g,
    "strokeWidth={active ? ICON_STROKE_ACTIVE : ICON_STROKE}",
  );

  for (const re of THICK) {
    text = text.replace(re, "strokeWidth={ICON_STROKE}");
  }

  // Chart gauges with strokeWidth={2} already covered; leave SVG charts that use large viewBox numbers alone if not lucide.
  // page.tsx donut strokeWidth="16" is chart geometry — leave it.

  if (text.includes("ICON_STROKE")) {
    text = ensureImport(text, importPath, "ICON_STROKE");
  }
  if (text.includes("ICON_STROKE_ACTIVE")) {
    text = ensureImport(text, importPath, "ICON_STROKE_ACTIVE");
    // ensure both in same import
    if (
      text.includes(`ICON_STROKE_ACTIVE`) &&
      text.includes(`from "${importPath}"`)
    ) {
      text = text.replace(
        new RegExp(
          `import \\{([^}]*)\\} from "${importPath.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"`,
        ),
        (_, mid) => {
          const parts = new Set(
            mid
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean),
          );
          parts.add("ICON_STROKE");
          parts.add("ICON_STROKE_ACTIVE");
          return `import { ${[...parts].join(", ")} } from "${importPath}"`;
        },
      );
    }
  }

  if (text !== before) {
    fs.writeFileSync(abs, text);
    console.log("updated", rel);
  } else {
    console.log("unchanged", rel);
  }
}

for (const f of backendFiles) fixFile(f, "@/lib/iconography");
for (const f of appFiles) fixFile(f, "@/constants/icons");
