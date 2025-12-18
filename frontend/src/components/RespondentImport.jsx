import { useState } from 'react';
import { respondentAPI } from '../services/api';
import Swal from 'sweetalert2';

const RespondentImport = ({ teamId, onImportSuccess, onClose }) => {
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  // Handle file selection
  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      validateAndSetFile(file);
    }
  };

  // Validate file
  const validateAndSetFile = (file) => {
    const validExtensions = ['.xlsx', '.xls'];
    const fileExtension = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();
    
    if (!validExtensions.includes(fileExtension)) {
      Swal.fire({
        title: 'Format File Salah',
        text: 'File harus berformat .xlsx atau .xls',
        icon: 'warning',
        confirmButtonText: 'OK'
      });
      return;
    }

    if (file.size > 5 * 1024 * 1024) { // 5MB
      Swal.fire({
        title: 'File Terlalu Besar',
        text: 'Ukuran file maksimal 5MB',
        icon: 'warning',
        confirmButtonText: 'OK'
      });
      return;
    }

    setSelectedFile(file);
  };

  // Handle drag and drop
  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      validateAndSetFile(e.dataTransfer.files[0]);
    }
  };

  // Download template
  const handleDownloadTemplate = async () => {
    try {
      const response = await respondentAPI.downloadTemplate();
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'respondent_template.xlsx');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Error downloading template:', error);
      Swal.fire({
        title: 'Gagal!',
        text: 'Gagal mengunduh template',
        icon: 'error',
        confirmButtonText: 'Tutup',
        customClass: {
          confirmButton: 'swal-error-btn',
        },
      });
    }
  };

  // Upload and import
  const handleImport = async () => {
    if (!selectedFile) {
      Swal.fire({
        title: 'File Belum Dipilih',
        text: 'Pilih file Excel terlebih dahulu',
        icon: 'warning',
        confirmButtonText: 'OK'
      });
      return;
    }

    setUploading(true);

    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('team', teamId);

      const response = await respondentAPI.importExcel(formData);
      const { success_count, error_count, errors } = response.data;

      // Jika berhasil import semua tanpa error
      if (error_count === 0) {
        await Swal.fire({
          title: 'Import Berhasil!',
          html: `
            <div class="text-center">
              <p class="text-gray-800 mb-2">
                <strong>${success_count}</strong> respondent berhasil ditambahkan
              </p>
            </div>
          `,
          icon: 'success',
          confirmButtonText: 'OK'
        });
        
        onImportSuccess();
        onClose();
      } 
      // Jika ada error (beberapa berhasil, beberapa gagal)
      else if (success_count > 0 && error_count > 0) {
        let errorListHtml = '';
        if (errors && errors.length > 0) {
          errorListHtml = '<div class="mt-4 text-left max-h-48 overflow-y-auto">';
          errorListHtml += '<p class="font-semibold text-sm text-gray-700 mb-2">Detail Error:</p>';
          errorListHtml += '<ul class="list-disc pl-5 text-sm text-gray-600 space-y-1">';
          errors.forEach(err => {
            errorListHtml += `<li>Baris ${err.row}: ${err.error}</li>`;
          });
          errorListHtml += '</ul></div>';
        }

        await Swal.fire({
          title: 'Import Selesai dengan Peringatan',
          html: `
            <div class="text-center">
              <p class="text-gray-800 mb-1">
                <strong class="text-green-600">${success_count}</strong> respondent berhasil ditambahkan
              </p>
              <p class="text-gray-800 mb-2">
                <strong class="text-red-600">${error_count}</strong> respondent gagal ditambahkan
              </p>
              ${errorListHtml}
            </div>
          `,
          icon: 'warning',
          confirmButtonText: 'OK',
          width: '600px'
        });

        onImportSuccess();
        onClose();
      }
      // Jika semua gagal
      else {
        let errorListHtml = '';
        if (errors && errors.length > 0) {
          errorListHtml = '<div class="mt-4 text-left max-h-48 overflow-y-auto">';
          errorListHtml += '<p class="font-semibold text-sm text-gray-700 mb-2">Detail Error:</p>';
          errorListHtml += '<ul class="list-disc pl-5 text-sm text-gray-600 space-y-1">';
          errors.forEach(err => {
            errorListHtml += `<li>Baris ${err.row}: ${err.error}</li>`;
          });
          errorListHtml += '</ul></div>';
        }

        await Swal.fire({
          title: 'Import Gagal',
          html: `
            <div class="text-center">
              <p class="text-gray-800 mb-2">
                Semua data gagal diimport
              </p>
              ${errorListHtml}
            </div>
          `,
          icon: 'error',
          confirmButtonText: 'OK',
          width: '600px'
        });
      }

    } catch (error) {
      console.error('Error importing:', error);
      
      // Cek apakah error terkait subscription
      const errorMessage = error.response?.data?.detail || error.response?.data?.error || '';
      
      if (errorMessage.includes('Subscription') || 
          errorMessage.includes('subscription') || 
          errorMessage.includes('berakhir') ||
          errorMessage.includes('expired') ||
          errorMessage.includes('read_only')) {
        
        // Tampilkan modal khusus untuk subscription expired
        await Swal.fire({
          title: 'Gagal!',
          html: `
            <div class="text-center">
              <p class="mb-2 text-gray-800">Subscription telah berakhir. Hanya akses read_only yang di izinkan</p>
            </div>
          `,
          icon: 'error',
          confirmButtonText: 'Tutup',
          customClass: {
            confirmButton: 'swal-error-btn',
          },
        });
        
        onClose();
      } else {
        // Error lainnya
        const displayError = errorMessage || 'Gagal mengimport file';
        
        await Swal.fire({
          title: 'Import Gagal',
          text: displayError,
          icon: 'error',
          confirmButtonText: 'Tutup',
          customClass: {
            confirmButton: 'swal-error-btn',
          },
        });
      }
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="p-6 border-b border-gray-200">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="bg-green-100 p-2 rounded-lg">
                <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                </svg>
              </div>
              <div>
                <h3 className="text-xl font-bold text-gray-900">Import Respondent</h3>
                <p className="text-sm text-gray-500">Upload file Excel untuk menambahkan respondent</p>
              </div>
            </div>
            <button
              onClick={onClose}
              disabled={uploading}
              className="text-gray-400 hover:text-gray-600 disabled:opacity-50"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {/* Download Template Section */}
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <div className="flex items-start gap-3">
              <svg className="w-5 h-5 text-blue-600 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <div className="flex-1">
                <h4 className="font-semibold text-blue-900 mb-1">Belum punya template?</h4>
                <p className="text-sm text-blue-700 mb-3">
                  Download template Excel terlebih dahulu untuk memastikan format data sesuai
                </p>
                <button
                  onClick={handleDownloadTemplate}
                  className="inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium"
                >
                  <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  Download Template
                </button>
              </div>
            </div>
          </div>

          {/* Upload Area */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Upload File Excel
            </label>
            <div
              className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
                dragActive 
                  ? 'border-indigo-500 bg-indigo-50' 
                  : 'border-gray-300 hover:border-gray-400'
              }`}
              onDragEnter={handleDrag}
              onDragLeave={handleDrag}
              onDragOver={handleDrag}
              onDrop={handleDrop}
            >
              {selectedFile ? (
                <div className="space-y-3">
                  <div className="inline-flex items-center justify-center w-16 h-16 bg-green-100 rounded-full">
                    <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                  </div>
                  <div>
                    <p className="font-medium text-gray-900">{selectedFile.name}</p>
                    <p className="text-sm text-gray-500">
                      {(selectedFile.size / 1024).toFixed(2)} KB
                    </p>
                  </div>
                  <button
                    onClick={() => setSelectedFile(null)}
                    disabled={uploading}
                    className="text-sm text-red-600 hover:text-red-700 font-medium disabled:opacity-50"
                  >
                    Hapus File
                  </button>
                </div>
              ) : (
                <>
                  <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                  </svg>
                  <p className="mt-2 text-sm text-gray-600">
                    Drag & drop file Excel atau{' '}
                    <label className="text-indigo-600 hover:text-indigo-700 cursor-pointer font-medium">
                      pilih file
                      <input
                        type="file"
                        className="hidden"
                        accept=".xlsx,.xls"
                        onChange={handleFileChange}
                        disabled={uploading}
                      />
                    </label>
                  </p>
                  <p className="text-xs text-gray-500 mt-1">
                    Format: .xlsx atau .xls (Maksimal 5MB)
                  </p>
                </>
              )}
            </div>
          </div>

          {/* Format Guidelines */}
          <div className="bg-gray-50 rounded-lg p-4">
            <h4 className="font-semibold text-gray-900 mb-2 text-sm">Format Data Excel:</h4>
            <ul className="space-y-1 text-sm text-gray-600">
              <li className="flex items-start gap-2">
                <span className="text-indigo-600 mt-0.5">•</span>
                <span>Kolom 1: Name (wajib diisi)</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-indigo-600 mt-0.5">•</span>
                <span>Kolom 2: Email (wajib diisi, harus unik per tim)</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-indigo-600 mt-0.5">•</span>
                <span>Kolom 3: Phone (opsional)</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Footer */}
        <div className="p-6 border-t border-gray-200 bg-gray-50 flex items-center justify-end gap-3">
          <button
            onClick={onClose}
            disabled={uploading}
            className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors font-medium disabled:opacity-50"
          >
            Batal
          </button>
          <button
            onClick={handleImport}
            disabled={!selectedFile || uploading}
            className="px-6 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center"
          >
            {uploading ? (
              <>
                <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Mengimport...
              </>
            ) : (
              <>
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                </svg>
                Import Sekarang
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default RespondentImport;