import { ComponentList } from '@/components/sbom/ComponentList';

export default function SBOMPage() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50">
          Software Bill of Materials (SBOM) Explorer
        </h1>
      </div>
      <ComponentList />
    </div>
  );
}
