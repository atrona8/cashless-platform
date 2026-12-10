import { CashPosition } from '@/features/platform/cash-position';
import { UvCoverage } from '@/features/platform-uv-coverage/uv-coverage';
import { PlatformOverviewTiles } from '@/features/platform-overview/platform-overview';

// PLT-01 : tuiles de la vue d'ensemble (14m) au-dessus de la trésorerie ; chaque bloc lit sa propre opération.
export default function PlatformPage() {
  return (
    <>
      <PlatformOverviewTiles />
      <CashPosition />
      <UvCoverage />
    </>
  );
}
