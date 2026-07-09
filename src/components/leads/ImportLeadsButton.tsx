'use client';

import { useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Upload, Download, CheckCircle, AlertCircle } from 'lucide-react';

interface ImportResult {
  imported: number;
  errors: number;
  total: number;
  details: { row: number; error: string }[];
}

export function ImportLeadsButton() {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) setSelectedFile(file);
  }

  async function handleImport() {
    if (!selectedFile) return;
    setLoading(true);
    setResult(null);

    const formData = new FormData();
    formData.append('file', selectedFile);

    const res = await fetch('/api/import/leads', { method: 'POST', body: formData });
    const data = await res.json();
    setResult(data);
    setLoading(false);

    if (data.imported > 0) {
      router.refresh();
    }
  }

  function handleClose() {
    setOpen(false);
    setResult(null);
    setSelectedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  const csvTemplate = [
    'full_name,phone_number,email_address,source,preferred_location,budget_min,budget_max,property_type',
    'John Adeyemi,+2348012345678,john@email.com,referral,Lekki Phase 1,25000000,50000000,apartment',
    'Amaka Obi,+2348098765432,,facebook_ads,Victoria Island,,,duplex',
  ].join('\n');

  function downloadTemplate() {
    const blob = new Blob([csvTemplate], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'leads-import-template.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)} leftIcon={<Upload className="w-4 h-4" />}>
        Import CSV
      </Button>

      <Modal open={open} onClose={handleClose} title="Import Leads from CSV" size="lg">
        {!result ? (
          <div className="space-y-5">
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 text-sm text-blue-800">
              <p className="font-semibold mb-1">CSV Format Requirements</p>
              <ul className="space-y-0.5 text-xs list-disc list-inside text-blue-700">
                <li><strong>Required:</strong> full_name, phone_number, source</li>
                <li><strong>Optional:</strong> email_address, preferred_location, budget_min, budget_max, property_type</li>
                <li>Source values: website, facebook_ads, instagram_ads, whatsapp, referral, walk_in, property_portals, other</li>
                <li>Leads are auto-assigned via round-robin to active sales agents</li>
              </ul>
              <button onClick={downloadTemplate}
                className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:underline">
                <Download className="w-3.5 h-3.5" /> Download template CSV
              </button>
            </div>

            <div
              className="border-2 border-dashed border-gray-300 rounded-xl p-8 text-center hover:border-[#1E6FFF] transition-colors cursor-pointer"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="w-8 h-8 text-gray-300 mx-auto mb-2" />
              {selectedFile ? (
                <div>
                  <p className="text-sm font-semibold text-gray-900">{selectedFile.name}</p>
                  <p className="text-xs text-gray-500">{(selectedFile.size / 1024).toFixed(1)} KB</p>
                </div>
              ) : (
                <div>
                  <p className="text-sm text-gray-600">Click to select a CSV file</p>
                  <p className="text-xs text-gray-400 mt-1">or drag and drop</p>
                </div>
              )}
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={handleFileChange}
            />

            <div className="flex gap-3">
              <Button type="button" variant="outline" onClick={handleClose} className="flex-1">Cancel</Button>
              <Button
                onClick={handleImport}
                loading={loading}
                disabled={!selectedFile}
                className="flex-1"
              >
                Import Leads
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className={`rounded-xl p-5 ${result.errors === 0 ? 'bg-emerald-50 border border-emerald-200' : 'bg-amber-50 border border-amber-200'}`}>
              <div className="flex items-center gap-3 mb-3">
                {result.errors === 0 ? (
                  <CheckCircle className="w-6 h-6 text-emerald-600" />
                ) : (
                  <AlertCircle className="w-6 h-6 text-amber-600" />
                )}
                <div>
                  <p className="font-bold text-gray-900">Import Complete</p>
                  <p className="text-sm text-gray-600">
                    {result.imported} imported · {result.errors} errors · {result.total} total rows
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="bg-white rounded-lg py-3">
                  <p className="text-2xl font-extrabold text-emerald-600">{result.imported}</p>
                  <p className="text-xs text-gray-500">Imported</p>
                </div>
                <div className="bg-white rounded-lg py-3">
                  <p className="text-2xl font-extrabold text-red-500">{result.errors}</p>
                  <p className="text-xs text-gray-500">Errors</p>
                </div>
                <div className="bg-white rounded-lg py-3">
                  <p className="text-2xl font-extrabold text-gray-900">{result.total}</p>
                  <p className="text-xs text-gray-500">Total</p>
                </div>
              </div>
            </div>

            {result.details.length > 0 && (
              <div>
                <p className="text-xs font-bold text-gray-700 mb-2">Row Errors:</p>
                <div className="bg-red-50 rounded-lg divide-y divide-red-100 max-h-48 overflow-y-auto">
                  {result.details.map(({ row, error }) => (
                    <div key={row} className="px-3 py-2 flex items-start gap-2">
                      <span className="text-xs font-mono text-red-400 shrink-0">Row {row}</span>
                      <span className="text-xs text-red-700">{error}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <Button onClick={handleClose} className="w-full">Done</Button>
          </div>
        )}
      </Modal>
    </>
  );
}
