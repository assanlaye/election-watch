/**
 * Provision or rotate an administrator from environment variables.
 *
 * Required:
 *   IEC_PROVISION_USERNAME
 *   IEC_PROVISION_PASSWORD
 *   IEC_PROVISION_ROLE=chairman|unit_admin
 *   IEC_PROVISION_UNIT=UTGSU|ITCA|ECOMANSA|SoSHSA
 *
 * Optional:
 *   IEC_PROVISION_ROTATE=1  — update password for an existing username
 *
 *   npx tsx prisma/provision-admin.ts
 */
import bcrypt from "bcryptjs";

import {
  assertSafeAdminProvisioningTarget,
  requireEnvPassword,
} from "../src/lib/adminCredentials";
import { prisma } from "../src/lib/prisma";

async function main() {
  assertSafeAdminProvisioningTarget();

  const username = process.env.IEC_PROVISION_USERNAME?.trim();
  const role = process.env.IEC_PROVISION_ROLE?.trim();
  const unitCode = process.env.IEC_PROVISION_UNIT?.trim();
  const rotate = process.env.IEC_PROVISION_ROTATE === "1";
  if (!username || !role || !unitCode) {
    throw new Error(
      "IEC_PROVISION_USERNAME, IEC_PROVISION_ROLE and IEC_PROVISION_UNIT are required",
    );
  }
  if (role !== "chairman" && role !== "unit_admin") {
    throw new Error("IEC_PROVISION_ROLE must be chairman or unit_admin");
  }
  const password = requireEnvPassword("IEC_PROVISION_PASSWORD");

  const unit = await prisma.organizationUnit.findUnique({
    where: { code: unitCode },
  });
  if (!unit) {
    throw new Error(`Unknown organization unit ${unitCode}`);
  }

  const existing = await prisma.adminUser.findUnique({ where: { username } });
  if (existing && !rotate) {
    throw new Error(
      "Administrator already exists. Set IEC_PROVISION_ROTATE=1 to rotate the password.",
    );
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const admin = existing
    ? await prisma.adminUser.update({
        where: { id: existing.id },
        data: { passwordHash, role, isActive: true },
      })
    : await prisma.adminUser.create({
        data: { username, passwordHash, role, isActive: true },
      });

  await prisma.adminAssignment.upsert({
    where: { adminId_unitId: { adminId: admin.id, unitId: unit.id } },
    create: {
      adminId: admin.id,
      unitId: unit.id,
      role: role === "chairman" ? "university_chairman" : "unit_admin",
      isActive: true,
    },
    update: { isActive: true },
  });

  console.log(
    JSON.stringify({
      ok: true,
      username: admin.username,
      role: admin.role,
      unit: unit.code,
      rotated: Boolean(existing),
    }),
  );
}

main()
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
