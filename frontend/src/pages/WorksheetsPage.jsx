import { useEffect, useState } from 'react';
import PageHeader from '../components/PageHeader';
import WorksheetForm from '../components/worksheets/WorksheetForm';
import WorksheetPreview from '../components/worksheets/WorksheetPreview';
import { DEFAULT_WORKSHEET_CONFIG } from '../components/worksheets/worksheetConfig';

export default function WorksheetsPage() {
  const [config, setConfig] = useState(DEFAULT_WORKSHEET_CONFIG);

  // Revoke object URL on unmount to prevent memory leaks
  useEffect(() => {
    return () => {
      if (config.logoUrl) {
        URL.revokeObjectURL(config.logoUrl);
      }
    };
  }, [config.logoUrl]);

  function handleLogoChange(file) {
    if (config.logoUrl) {
      URL.revokeObjectURL(config.logoUrl);
    }
    const nextUrl = URL.createObjectURL(file);
    setConfig((prev) => ({
      ...prev,
      logoUrl: nextUrl,
      logoName: file.name,
    }));
  }

  function handleRemoveLogo() {
    if (config.logoUrl) {
      URL.revokeObjectURL(config.logoUrl);
    }
    setConfig((prev) => ({
      ...prev,
      logoUrl: '',
      logoName: '',
    }));
  }

  function handleReset() {
    if (config.logoUrl) {
      URL.revokeObjectURL(config.logoUrl);
    }
    setConfig(DEFAULT_WORKSHEET_CONFIG);
  }

  function handlePrint() {
    window.print();
  }

  return (
    <div>
      <div className="print:hidden">
        <PageHeader
          title="Worksheet Generator"
          subtitle="Create printable A4 learning activities for Nursery through Class 4 in English, Marathi, and Hindi."
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start print:block">
        <div className="xl:col-span-5 print:hidden">
          <WorksheetForm
            config={config}
            onChange={setConfig}
            onLogoChange={handleLogoChange}
            onRemoveLogo={handleRemoveLogo}
            onReset={handleReset}
            onPrint={handlePrint}
          />
        </div>

        <div className="xl:col-span-7 print:w-full">
          <WorksheetPreview config={config} />
        </div>
      </div>
    </div>
  );
}
