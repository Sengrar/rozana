import { migrationMissing } from "@/lib/migrations";

import { Bi } from "./bi";
import { Notice } from "./ui";

/** Shown instead of a screen whose database tables do not exist yet. */
export function MigrationNotice({ file }: { file: string }) {
  const { hi, en } = migrationMissing(file);
  return (
    <Notice>
      <Bi hi={hi} en={en} layout="stack" />
    </Notice>
  );
}
