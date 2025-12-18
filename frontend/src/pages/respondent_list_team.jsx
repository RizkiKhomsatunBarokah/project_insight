import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import DashboardLayout from '../components/DashboardLayout';
import RespondentImport from '../components/RespondentImport';
import { respondentAPI } from '../services/api';
import Swal from 'sweetalert2';

const RespondentList = () => {
  const navigate = useNavigate();
  const [respondents, setRespondents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedTeamId, setSelectedTeamId] = useState(null);
  const [selectedTeamRole, setSelectedTeamRole] = useState(null);
  const [selectedTeamName, setSelectedTeamName] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [editFormData, setEditFormData] = useState({});
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false); // State untuk modal import
  const [newRespondent, setNewRespondent] = useState({
    name: '',
    email: '',
    phone: ''
  });

  useEffect(() => {
    const teamId = localStorage.getItem('selected_team_id');
    const teamRole = localStorage.getItem('selected_team_role');
    const teamName = localStorage.getItem('selected_team_name');

    if (!teamId || !teamRole) {
      navigate('/respondents');
      return;
    }

    setSelectedTeamId(teamId);
    setSelectedTeamRole(teamRole);
    setSelectedTeamName(teamName);
    
    fetchRespondents(teamId);
  }, [navigate]); 

  const fetchRespondents = async (teamId) => {
    try {
      setLoading(true);
      setError(null);
      const response = await respondentAPI.getAll();
      const teamRespondents = response.data.filter(r => r.team == teamId);
      setRespondents(teamRespondents || []);
    } catch (err) {
      console.error('Error fetching respondents:', err);
      setError('Gagal memuat data respondent');
    } finally {
      setLoading(false);
    }
  };

  // Handler untuk refresh data setelah import berhasil
  const handleImportSuccess = () => {
    fetchRespondents(selectedTeamId);
    Swal.fire({
      title: 'Import Berhasil!',
      text: 'Data respondent berhasil diimport dari Excel',
      icon: 'success',
      confirmButtonText: 'OK'
    });
  };

  const handleAddRespondent = async () => {
    if (!newRespondent.name.trim()) {
      Swal.fire({
        title: 'Validasi Gagal',
        text: 'Nama respondent harus diisi',
        icon: 'warning',
        confirmButtonText: 'OK'
      });
      return;
    }

    if (!newRespondent.email.trim()) {
      Swal.fire({
        title: 'Validasi Gagal',
        text: 'Email respondent harus diisi',
        icon: 'warning',
        confirmButtonText: 'OK'
      });
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(newRespondent.email)) {
      Swal.fire({
        title: 'Validasi Gagal',
        text: 'Format email tidak valid',
        icon: 'warning',
        confirmButtonText: 'OK'
      });
      return;
    }

    try {
      const payload = {
        team: selectedTeamId,
        name: newRespondent.name,
        email: newRespondent.email,
        phone: newRespondent.phone || null
      };

      const response = await respondentAPI.create(payload);
      setRespondents([...respondents, response.data]);
      setNewRespondent({ name: '', email: '', phone: '' });
      setShowAddForm(false);

      await Swal.fire({
        title: 'Berhasil!',
        text: 'Respondent berhasil ditambahkan.',
        icon: 'success',
        confirmButtonText: 'OK'
      });
    } catch (err) {
      console.error('Error creating respondent:', err);
      Swal.fire({
        title: 'Gagal!',
        text: err.response?.data?.detail || 'Gagal menambahkan respondent',
        icon: 'error',
        confirmButtonText: 'Tutup',
        customClass: {
          confirmButton: 'swal-error-btn',
        },
      });
    }
  };

  const handleEditStart = (respondent) => {
    setEditingId(respondent.id);
    setEditFormData({
      name: respondent.name,
      email: respondent.email || '',
      phone: respondent.phone || ''
    });
  };

  const handleEditSave = async (id) => {
    if (!editFormData.name.trim()) {
      Swal.fire({
        title: 'Validasi Gagal',
        text: 'Nama respondent harus diisi',
        icon: 'warning',
        confirmButtonText: 'OK'
      });
      return;
    }
    if (!editFormData.email.trim()) {
      Swal.fire({
        title: 'Validasi Gagal',
        text: 'Email respondent harus diisi',
        icon: 'warning',
        confirmButtonText: 'OK'
      });
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(editFormData.email)) {
      Swal.fire({
        title: 'Validasi Gagal',
        text: 'Format email tidak valid',
        icon: 'warning',
        confirmButtonText: 'OK'
      });
      return;
    }

    try {
      const payload = {
        team: selectedTeamId,
        name: editFormData.name,
        email: editFormData.email,
        phone: editFormData.phone || null
      };

      const response = await respondentAPI.update(id, payload);
      setRespondents(respondents.map(r => r.id === id ? response.data : r));
      setEditingId(null);
      setEditFormData({});

      await Swal.fire({
        title: 'Berhasil!',
        text: 'Respondent berhasil diperbarui.',
        icon: 'success',
        confirmButtonText: 'OK'
      });
    } catch (err) {
      console.error('Error updating respondent:', err);
      Swal.fire({
        title: 'Gagal!',
        text: err.response?.data?.detail || 'Gagal mengubah respondent',
        icon: 'error',
        confirmButtonText: 'Tutup',
        customClass: {
          confirmButton: 'swal-error-btn',
        },
      });
    }
  };

  const handleDeleteRespondent = async (id, name) => {
    const confirmResult = await Swal.fire({
      title: 'Hapus Respondent?',
      text: `Apakah Anda yakin ingin menghapus "${name}"?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Ya, hapus',
      cancelButtonText: 'Batal',
      customClass: {
        confirmButton: 'swal-error-btn',
        cancelButton: 'swal-cancel-btn'
      }
    });

    if (!confirmResult.isConfirmed) return;

    try {
      await respondentAPI.delete(id);
      setRespondents(respondents.filter(r => r.id !== id));

      await Swal.fire({
        title: 'Berhasil!',
        text: 'Respondent berhasil dihapus.',
        icon: 'success',
        confirmButtonText: 'OK'
      });
    } catch (err) {
      console.error('Error deleting respondent:', err);
      Swal.fire({
        title: 'Gagal!',
        text: err.response?.data?.detail || 'Gagal menghapus respondent',
        icon: 'error',
        confirmButtonText: 'Tutup',
        customClass: {
          confirmButton: 'swal-error-btn',
        },
      });
    }
  };

  const isManager = selectedTeamRole === 'manager';
  const filteredRespondents = respondents.filter(r =>
    r.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (r.email && r.email.toLowerCase().includes(searchQuery.toLowerCase())) ||
    (r.phone && r.phone.includes(searchQuery))
  );

  const getRoleBadge = () => {
    if (isManager) {
      return { bg: 'bg-blue-100', text: 'text-blue-800', label: 'Manager - Full Access' };
    } else {
      return { bg: 'bg-purple-100', text: 'text-purple-800', label: 'Owner - View Only' };
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return '-';
    const date = new Date(dateString);
    return date.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">Memuat data respondent...</p>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  const roleBadge = getRoleBadge();

  return (
    <DashboardLayout>
      {/* Team Info Banner */}
      <div className="mb-6 bg-white rounded-lg shadow-sm p-4 border-l-4 border-indigo-500">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-3">
              <h2 className="text-lg font-semibold text-gray-900">
                {selectedTeamName}
              </h2>
              <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${roleBadge.bg} ${roleBadge.text}`}>
                {roleBadge.label}
              </span>
            </div>
          </div>
          <button
            onClick={() => {
              localStorage.removeItem('selected_team_id');
              localStorage.removeItem('selected_team_role');
              localStorage.removeItem('selected_team_name');
              navigate('/respondents');
            }}
            className="inline-flex items-center px-4 py-2 text-sm bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
          >
            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
            </svg>
            Ganti Tim
          </button>
        </div>
      </div>

      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Respondent</h1>
            <p className="text-gray-600">Kelola respondent tim Anda</p>
          </div>
          {isManager && (
            <div className="flex gap-3">
              <button
                onClick={() => setShowAddForm(!showAddForm)}
                className="inline-flex items-center px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
              >
                <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                Tambah Respondent
              </button>
              <button
                onClick={() => setShowImportModal(true)}
                className="inline-flex items-center px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
              >
                <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                </svg>
                Import Excel
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Add Form */}
      {showAddForm && isManager && (
        <div className="mb-6 p-6 bg-white border-2 border-indigo-200 rounded-lg shadow-sm">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Tambah Respondent Baru</h3>
          <p className="text-sm text-gray-600 mb-3">
            <span className="text-red-500">*</span> Wajib diisi
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
            <input
              type="text"
              placeholder="Nama *"
              value={newRespondent.name}
              onChange={(e) => setNewRespondent({...newRespondent, name: e.target.value})}
              className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
            />
            <input
              type="email"
              placeholder="Email *"
              value={newRespondent.email}
              onChange={(e) => setNewRespondent({...newRespondent, email: e.target.value})}
              className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
              required
            />
            <input
              type="tel"
              placeholder="Telepon (opsional)"
              value={newRespondent.phone}
              onChange={(e) => setNewRespondent({...newRespondent, phone: e.target.value})}
              className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
            />
          </div>
          <div className="flex gap-2">
            <button
              onClick={handleAddRespondent}
              className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 font-medium transition-colors"
            >
              Simpan
            </button>
            <button
              onClick={() => {
                setShowAddForm(false);
                setNewRespondent({ name: '', email: '', phone: '' });
              }}
              className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 font-medium transition-colors"
            >
              Batal
            </button>
          </div>
        </div>
      )}

      {/* Search */}
      <div className="mb-6">
        <div className="relative">
          <svg className="absolute left-3 top-3 h-5 w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            placeholder="Cari berdasarkan nama, email, atau telepon..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
          />
        </div>
      </div>

      {/* Error Message */}
      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
          <p className="text-sm text-red-800">{error}</p>
        </div>
      )}

      {/* Respondents Table */}
      <div className="bg-white shadow-sm rounded-lg overflow-hidden">
        {filteredRespondents.length === 0 ? (
          <div className="p-12 text-center">
            <svg className="mx-auto h-16 w-16 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
            </svg>
            <h3 className="mt-4 text-lg font-medium text-gray-900">Tidak ada respondent</h3>
            <p className="mt-2 text-sm text-gray-500">
              {searchQuery ? 'Tidak ada hasil yang sesuai dengan pencarian Anda' : 'Belum ada respondent untuk tim ini'}
            </p>
            {!searchQuery && isManager && (
              <div className="mt-6 flex gap-3 justify-center">
                <button
                  onClick={() => setShowAddForm(true)}
                  className="inline-flex items-center px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
                >
                  <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                  Tambah Respondent
                </button>
                <button
                  onClick={() => setShowImportModal(true)}
                  className="inline-flex items-center px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
                >
                  <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                  </svg>
                  Import Excel
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Nama</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Email</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Telepon</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Tanggal Dibuat</th>
                  {isManager && <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Aksi</th>}
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {filteredRespondents.map((respondent) => (
                  <tr key={respondent.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4">
                      {editingId === respondent.id && isManager ? (
                        <input
                          type="text"
                          value={editFormData.name}
                          onChange={(e) => setEditFormData({...editFormData, name: e.target.value})}
                          className="px-3 py-1 border border-gray-300 rounded focus:ring-2 focus:ring-indigo-500 focus:border-transparent w-full"
                        />
                      ) : (
                        <div className="text-sm font-medium text-gray-900">{respondent.name}</div>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      {editingId === respondent.id && isManager ? (
                        <input
                          type="email"
                          value={editFormData.email}
                          onChange={(e) => setEditFormData({...editFormData, email: e.target.value})}
                          className="px-3 py-1 border border-gray-300 rounded focus:ring-2 focus:ring-indigo-500 focus:border-transparent w-full"
                          required
                        />
                      ) : (
                        <div className="text-sm text-gray-600">{respondent.email || '-'}</div>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      {editingId === respondent.id && isManager ? (
                        <input
                          type="tel"
                          value={editFormData.phone}
                          onChange={(e) => setEditFormData({...editFormData, phone: e.target.value})}
                          className="px-3 py-1 border border-gray-300 rounded focus:ring-2 focus:ring-indigo-500 focus:border-transparent w-full"
                        />
                      ) : (
                        <div className="text-sm text-gray-600">{respondent.phone || '-'}</div>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-sm text-gray-600">
                        {formatDate(respondent.created_at)}
                      </div>
                    </td>
                    {isManager && (
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          {editingId === respondent.id ? (
                            <>
                              <button
                                onClick={() => handleEditSave(respondent.id)}
                                className="p-2 text-gray-600 hover:text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                                title="Simpan"
                              >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                </svg>
                              </button>
                              <button
                                onClick={() => setEditingId(null)}
                                className="p-2 text-gray-600 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                title="Batal"
                              >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                </svg>
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                onClick={() => handleEditStart(respondent)}
                                className="p-2 text-gray-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                title="Edit"
                              >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                </svg>
                              </button>
                              <button
                                onClick={() => handleDeleteRespondent(respondent.id, respondent.name)}
                                className="p-2 text-gray-600 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                title="Hapus"
                              >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                </svg>
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Import Modal */}
      {showImportModal && (
        <RespondentImport
          teamId={selectedTeamId}
          onImportSuccess={handleImportSuccess}
          onClose={() => setShowImportModal(false)}
        />
      )}
    </DashboardLayout>
  );
};

export default RespondentList;