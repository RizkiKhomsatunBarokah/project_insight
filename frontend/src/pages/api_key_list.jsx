import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import DashboardLayout from '../components/DashboardLayout';
import { apiKeyAPI } from '../services/api';
import Swal from 'sweetalert2';

const APIKeysList = () => {
  const navigate = useNavigate();
  const [apiKeys, setApiKeys] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newKeyName, setNewKeyName] = useState('');
  const [creating, setCreating] = useState(false);
  const [subscriptionExpired, setSubscriptionExpired] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  // Ambil data team dari localStorage
  const selectedTeamId = localStorage.getItem('selected_apikey_team_id');
  const selectedTeamName = localStorage.getItem('selected_apikey_team_name');
  const selectedTeamRole = localStorage.getItem('selected_apikey_team_role');

  useEffect(() => {
    // Jika tidak ada team yang dipilih, redirect ke team selection
    if (!selectedTeamId) {
      navigate('/api-keys');
      return;
    }
    fetchAPIKeys();
  }, [selectedTeamId]);

  const fetchAPIKeys = async () => {
    try {
      setLoading(true);
      // Kirim team_id sebagai query parameter (sama seperti webhook)
      const response = await apiKeyAPI.getAll(`?team_id=${selectedTeamId}`);
      
      // Filter API keys berdasarkan team yang dipilih
      const filteredKeys = response.data.filter(
        key => key.team.toString() === selectedTeamId.toString()
      );
      
      setApiKeys(filteredKeys);
      setSubscriptionExpired(false);
    } catch (error) {
      console.error('Error fetching API keys:', error);
      
      // Cek apakah error karena subscription expired
      if (error.response?.status === 403) {
        const errorMessage = error.response?.data?.detail || 'Subscription telah berakhir';
        setSubscriptionExpired(true);
        setMessage({ 
          type: 'error', 
          text: errorMessage
        });
        setApiKeys([]);
      } else {
        Swal.fire({
          icon: 'error',
          title: 'Gagal Memuat Data',
          text: 'Terjadi kesalahan saat memuat API keys',
          confirmButtonText: 'OK',
          customClass: { confirmButton: 'swal-error-btn' }
        });
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCreateKey = async (e) => {
    e.preventDefault();
    
    if (!newKeyName.trim()) {
      Swal.fire({
        icon: 'warning',
        title: 'Nama Tidak Boleh Kosong',
        text: 'Silakan masukkan nama untuk API key',
        confirmButtonText: 'OK',
        customClass: { confirmButton: 'swal-error-btn' }
      });
      return;
    }

    try {
      setCreating(true);
      const response = await apiKeyAPI.create({
        team: parseInt(selectedTeamId),
        name: newKeyName.trim()
      });

      setShowCreateModal(false);
      setNewKeyName('');
      
      // Refresh list
      await fetchAPIKeys();

      // Show success modal dengan key
      Swal.fire({
        icon: 'success',
        title: 'API Key Berhasil Dibuat!',
        html: `
          <div class="text-left">
            <p class="mb-2"><strong>Nama:</strong> ${response.data.name}</p>
            <p class="mb-2"><strong>Key:</strong></p>
            <div class="bg-gray-100 p-3 rounded break-all font-mono text-sm">
              ${response.data.key}
            </div>
            <p class="text-red-600 text-sm mt-3">
              ⚠️ Simpan key ini dengan aman! Anda tidak akan bisa melihatnya lagi.
            </p>
          </div>
        `,
        confirmButtonText: 'Saya Sudah Menyimpannya',
        customClass: { confirmButton: 'swal-success-btn' },
        allowOutsideClick: false
      });

    } catch (error) {
      console.error('Error creating API key:', error);
      Swal.fire({
        icon: 'error',
        title: 'Gagal Membuat API Key',
        text: error.response?.data?.detail || 'Terjadi kesalahan',
        confirmButtonText: 'Tutup',
        customClass: { confirmButton: 'swal-error-btn' }
      });
    } finally {
      setCreating(false);
    }
  };

  const handleRevokeKey = async (keyId, keyPrefix) => {
    const result = await Swal.fire({
      title: 'Nonaktifkan API Key?',
      text: `Key ${keyPrefix}... akan dinonaktifkan dan tidak bisa digunakan lagi.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Ya, Nonaktifkan',
      cancelButtonText: 'Batal',
      customClass: {
        confirmButton: 'swal-error-btn',
        cancelButton: 'swal2-cancel'
      }
    });

    if (result.isConfirmed) {
      try {
        await apiKeyAPI.revoke(keyId);
        
        Swal.fire({
          icon: 'success',
          title: 'Berhasil!',
          text: `API Key ${keyPrefix}... telah dinonaktifkan`,
          confirmButtonText: 'OK',
          customClass: { confirmButton: 'swal-success-btn' }
        });

        await fetchAPIKeys();
      } catch (error) {
        console.error('Error revoking key:', error);
        Swal.fire({
          icon: 'error',
          title: 'Gagal Menonaktifkan',
          text: error.response?.data?.detail || 'Terjadi kesalahan',
          confirmButtonText: 'OK',
          customClass: { confirmButton: 'swal-error-btn' }
        });
      }
    }
  };

  const handleActivateKey = async (keyId, keyPrefix) => {
    const result = await Swal.fire({
      title: 'Aktifkan API Key?',
      text: `Key ${keyPrefix}... akan diaktifkan kembali.`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Ya, Aktifkan',
      cancelButtonText: 'Batal',
      customClass: {
        confirmButton: 'swal-success-btn',
        cancelButton: 'swal2-cancel'
      }
    });

    if (result.isConfirmed) {
      try {
        await apiKeyAPI.activate(keyId);
        
        Swal.fire({
          icon: 'success',
          title: 'Berhasil!',
          text: `API Key ${keyPrefix}... telah diaktifkan`,
          confirmButtonText: 'OK',
          customClass: { confirmButton: 'swal-success-btn' }
        });

        await fetchAPIKeys();
      } catch (error) {
        console.error('Error activating key:', error);
        Swal.fire({
          icon: 'error',
          title: 'Gagal Mengaktifkan',
          text: error.response?.data?.detail || 'Terjadi kesalahan',
          confirmButtonText: 'OK',
          customClass: { confirmButton: 'swal-error-btn' }
        });
      }
    }
  };

  const handleDeleteKey = async (keyId, keyPrefix) => {
    const result = await Swal.fire({
      title: 'Hapus API Key?',
      html: `
        <p>Key <strong>${keyPrefix}...</strong> akan dihapus <strong>permanen</strong>.</p>
        <p class="text-red-600 mt-2">Tindakan ini tidak dapat dibatalkan!</p>
      `,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Ya, Hapus Permanen',
      cancelButtonText: 'Batal',
      customClass: {
        confirmButton: 'swal-error-btn',
        cancelButton: 'swal2-cancel'
      }
    });

    if (result.isConfirmed) {
      try {
        await apiKeyAPI.delete(keyId);
        
        Swal.fire({
          icon: 'success',
          title: 'Berhasil Dihapus!',
          text: `API Key ${keyPrefix}... telah dihapus permanen`,
          confirmButtonText: 'OK',
          customClass: { confirmButton: 'swal-success-btn' }
        });

        await fetchAPIKeys();
      } catch (error) {
        console.error('Error deleting key:', error);
        Swal.fire({
          icon: 'error',
          title: 'Gagal Menghapus',
          text: error.response?.data?.detail || 'Terjadi kesalahan',
          confirmButtonText: 'OK',
          customClass: { confirmButton: 'swal-error-btn' }
        });
      }
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return '-';
    const date = new Date(dateString);
    return date.toLocaleString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    Swal.fire({
      icon: 'success',
      title: 'Tersalin!',
      text: 'Key prefix telah disalin ke clipboard',
      timer: 1500,
      showConfirmButton: false
    });
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">Memuat API keys...</p>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <button
              onClick={() => navigate('/api-keys')}
              className="flex items-center text-gray-600 hover:text-gray-900 mb-2"
            >
              <svg className="w-5 h-5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
              Kembali ke Tim List
            </button>
            <h1 className="text-3xl font-bold text-gray-900">
              API Keys - {selectedTeamName}
            </h1>
          </div>
          {!subscriptionExpired && (
            <button
              onClick={() => setShowCreateModal(true)}
              className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors shadow-sm"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Buat API Key Baru
            </button>
          )}
        </div>

        {/* Subscription Expired Alert */}
        {subscriptionExpired && (
          <div className="px-6 py-4 rounded-lg bg-red-50 border-l-4 border-red-500">
            <div className="flex items-start">
              <svg className="w-6 h-6 text-red-500 mr-3 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              <div className="flex-1">
                <h3 className="text-sm font-semibold text-red-800 mb-1">
                  Akses API Keys Dibatasi
                </h3>
                <p className="text-sm text-red-700">
                  {message.text}
                </p>
                <p className="text-sm text-red-600 mt-2">
                  Hubungi owner tim untuk memperpanjang paket subscription.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Info Alert - Hidden when subscription expired */}
        {!subscriptionExpired && (
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
            <div className="flex gap-3">
              <svg className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              <div className="text-sm">
                <p className="font-medium text-yellow-800 mb-1">Penting: Keamanan API Key</p>
                <ul className="text-yellow-700 space-y-1">
                  <li>• Simpan API key Anda dengan aman, jangan bagikan ke pihak yang tidak terpercaya</li>
                  <li>• Anda hanya bisa melihat key lengkap saat pertama kali dibuat</li>
                  <li>• Jika key bocor, segera nonaktifkan dan buat yang baru</li>
                </ul>
              </div>
            </div>
          </div>
        )}

        {/* API Keys List or Empty State */}
        {!subscriptionExpired && (
          <>
            {apiKeys.length === 0 ? (
              <div className="bg-white rounded-lg shadow-sm p-12 text-center">
                <svg className="mx-auto h-16 w-16 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
                </svg>
                <h3 className="mt-4 text-lg font-medium text-gray-900">
                  Belum Ada API Key
                </h3>
                <p className="mt-2 text-sm text-gray-500">
                  Buat API key pertama Anda untuk mulai integrasi dengan sistem external
                </p>
                <button
                  onClick={() => setShowCreateModal(true)}
                  className="mt-6 inline-flex items-center px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
                >
                  <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                  Buat API Key
                </button>
              </div>
            ) : (
              <div className="bg-white rounded-lg shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Nama & Key
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Status
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Terakhir Digunakan
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Dibuat
                        </th>
                        <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Aksi
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {apiKeys.map((key) => (
                        <tr key={key.id} className="hover:bg-gray-50">
                          <td className="px-6 py-4">
                            <div>
                              <p className="text-sm font-medium text-gray-900">{key.name}</p>
                              <div className="flex items-center gap-2 mt-1">
                                <code className="text-xs bg-gray-100 px-2 py-1 rounded font-mono text-gray-700">
                                  {key.key_prefix}...
                                </code>
                                <button
                                  onClick={() => copyToClipboard(key.key_prefix)}
                                  className="text-gray-400 hover:text-gray-600"
                                  title="Copy prefix"
                                >
                                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                                  </svg>
                                </button>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            {key.is_active ? (
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                                <span className="w-2 h-2 bg-green-500 rounded-full mr-1.5"></span>
                                Aktif
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
                                <span className="w-2 h-2 bg-red-500 rounded-full mr-1.5"></span>
                                Nonaktif
                              </span>
                            )}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                            {formatDate(key.last_used_at)}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="text-sm">
                              <p className="text-gray-900">{formatDate(key.created_at)}</p>
                              <p className="text-gray-500">{key.created_by_email}</p>
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                            <div className="flex items-center justify-end gap-2">
                              {key.is_active ? (
                                <button
                                  onClick={() => handleRevokeKey(key.id, key.key_prefix)}
                                  className="text-yellow-600 hover:text-yellow-900"
                                  title="Nonaktifkan"
                                >
                                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                                  </svg>
                                </button>
                              ) : (
                                <button
                                  onClick={() => handleActivateKey(key.id, key.key_prefix)}
                                  className="text-green-600 hover:text-green-900"
                                  title="Aktifkan"
                                >
                                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                                  </svg>
                                </button>
                              )}
                              <button
                                onClick={() => handleDeleteKey(key.id, key.key_prefix)}
                                className="text-red-600 hover:text-red-900"
                                title="Hapus"
                              >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                </svg>
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}

        {/* Documentation Section - Hidden when subscription expired */}
        {!subscriptionExpired && (
          <div className="bg-white rounded-lg shadow-sm p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Cara Menggunakan API Key</h3>
            <div className="space-y-4 text-sm text-gray-600">
              <div>
                <p className="font-medium text-gray-900 mb-2">1. Tambahkan ke Header Request:</p>
                <pre className="bg-gray-50 p-3 rounded border border-gray-200 overflow-x-auto">
{`Authorization: Bearer ins_live_your_api_key_here`}
                </pre>
              </div>
              <div>
                <p className="font-medium text-gray-900 mb-2">2. Contoh Request (cURL):</p>
                <pre className="bg-gray-50 p-3 rounded border border-gray-200 overflow-x-auto">
{`curl -X GET "http://localhost:8000/api/surveys/surveys/" \\
  -H "Authorization: Bearer ins_live_your_api_key_here"`}
                </pre>
              </div>
              <div>
                <p className="font-medium text-gray-900 mb-2">3. Penggunaan API Key:</p>
                <pre className="bg-gray-50 p-3 rounded border border-gray-200 overflow-x-auto">
{`API Key bisa digunakan untuk Survey, Pertanyaan, Opsi, Response, Export Response, Respondent dan Distribusi Survey`}
                </pre>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Create Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4">
            <div className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xl font-bold text-gray-900">Buat API Key Baru</h3>
                <button
                  onClick={() => {
                    setShowCreateModal(false);
                    setNewKeyName('');
                  }}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <form onSubmit={handleCreateKey}>
                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Nama API Key <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={newKeyName}
                    onChange={(e) => setNewKeyName(e.target.value)}
                    placeholder="contoh: Production API Key"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    required
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    Berikan nama yang deskriptif untuk memudahkan identifikasi
                  </p>
                </div>

                <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-4">
                  <p className="text-sm text-blue-800">
                    <strong>Team:</strong> {selectedTeamName}
                  </p>
                </div>

                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setShowCreateModal(false);
                      setNewKeyName('');
                    }}
                    className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={creating}
                    className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:bg-gray-400 disabled:cursor-not-allowed"
                  >
                    {creating ? 'Membuat...' : 'Buat Key'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
};

export default APIKeysList;