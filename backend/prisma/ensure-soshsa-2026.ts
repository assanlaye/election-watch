/**
 * Idempotent: create SoSHSA org unit + admin only.
 * Does NOT create an election — unit admins create races in the admin UI
 * once they have a candidate slate.
 *
 * Requires IEC_SOSHSA_PASSWORD. Never overwrites an existing password.
 *
 *   npx tsx prisma/ensure-soshsa-2026.ts
 */
import bcrypt from "bcryptjs";

import {
  assertSafeAdminProvisioningTarget,
  requireEnvPassword,
  unitAdminProvisioningAllowed,
} from "../src/lib/adminCredentials";
import { prisma } from "../src/lib/prisma";

async function main() {
  assertSafeAdminProvisioningTarget();
  if (!unitAdminProvisioningAllowed()) {
    throw new Error(
      "Development unit-admin provisioning is disabled in this environment",
    );
  }

  const unit = await prisma.organizationUnit.upsert({
    where: { code: "SoSHSA" },
    create: {
      code: "SoSHSA",
      name: "School of Medicine & Allied Health Sciences Association",
      kind: "association",
      isActive: true,
    },
    update: {
      name: "School of Medicine & Allied Health Sciences Association",
      kind: "association",
      isActive: true,
    },
  });

  const existing = await prisma.adminUser.findUnique({
    where: { username: "soshsa" },
  });
  const admin =
    existing ??
    (await prisma.adminUser.create({
      data: {
        username: "soshsa",
        passwordHash: await bcrypt.hash(
          requireEnvPassword("IEC_SOSHSA_PASSWORD"),
          10,
        ),
        role: "unit_admin",
        isActive: true,
      },
    }));

  const existingAssignment = await prisma.adminAssignment.findFirst({
    where: { adminId: admin.id, unitId: unit.id },
  });
  if (!existingAssignment) {
    await prisma.adminAssignment.create({
      data: {
        adminId: admin.id,
        unitId: unit.id,
        role: "unit_admin",
        isActive: true,
      },
    });
  } else if (!existingAssignment.isActive) {
    await prisma.adminAssignment.update({
      where: { id: existingAssignment.id },
      data: { isActive: true, role: "unit_admin" },
    });
  }

  const emptyShells = await prisma.election.findMany({
    where: {
      OR: [
        { type: { equals: "SoSHSA", mode: "insensitive" } },
        { title: { equals: "SoSHSA", mode: "insensitive" } },
      ],
    },
    select: {
      id: true,
      year: true,
      status: true,
      _count: { select: { candidates: true, ballots: true } },
    },
  });

  const removed: string[] = [];
  for (const e of emptyShells) {
    if (e._count.candidates > 0 || e._count.ballots > 0) continue;
    await prisma.$transaction(async (tx) => {
      await tx.resultsRelease.deleteMany({ where: { electionId: e.id } });
      await tx.announcement.deleteMany({ where: { electionId: e.id } });
      await tx.eligibleVoter.deleteMany({ where: { electionId: e.id } });
      await tx.partyCamp.deleteMany({ where: { electionId: e.id } });
      await tx.pollingStation.deleteMany({ where: { electionId: e.id } });
      await tx.election.delete({ where: { id: e.id } });
    });
    removed.push(`${e.year}/${e.status}/${e.id}`);
  }

  console.log(
    JSON.stringify(
      {
        unit: unit.code,
        admin: existing
          ? "soshsa (existing account left unchanged)"
          : "soshsa (created from IEC_SOSHSA_PASSWORD)",
        election: "none (create in admin when candidates are ready)",
        removedEmptyShells: removed,
      },
      null,
      2,
    ),
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
