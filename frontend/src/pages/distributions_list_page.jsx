import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import DashboardLayout from '../components/DashboardLayout';
import { teamAPI, distributionAPI } from '../services/api';
import Swal from 'sweetalert2';

const DistributionList = () => {
  const navigate = useNavigate();
  const [distributions, setDistributions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTeam, setSelectedTeam] = useState(null);
  const [userRole, setUserRole] = useState(null);

  useEffect(() => {
    checkTeamSelection();
  }, []);

  const checkTeamSelection = async () => {
    //ambil data dari localstorage
    const teamId = localStorage.getItem('selected_dist_team_id');
    const teamRole = localStorage.getItem('selected_dist_team_role');

    //jika user yang login tidak memiliki team ataupun tim role
    if (!teamId || !teamRole) {
      navigate('/distributions');
      return;
    }

    setUserRole(teamRole); //simpan teamRole

    try {
      const teamResponse = await teamAPI.getById(teamId); 
      setSelectedTeam(teamResponse.data);
      fetchDistributions(teamId);
    } catch (error) {
      console.error('Error fetching team:', error);
      setLoading(false);
    }
  };

  //ambil data distribusi
  const fetchDistributions = async (teamId) => {
    try {
      const response = await distributionAPI.getAll();
      const teamDistributions = response.data.filter( //filter data agar distribusi yang sesuai dengan tim dan tipe distribusi nya private
        (dist) => dist.survey && dist.survey.team === parseInt(teamId) && dist.survey.distribution_type === 'private'
      );
      setDistributions(teamDistributions);
    } catch (error) {
      console.error('Error fetching distributions:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id, surveyTitle, respondentCount) => {
    const result = await Swal.fire({
      title: 'Hapus Distribusi?',
      text: `Apakah Anda yakin ingin menghapus distribusi survey "${surveyTitle}" dengan ${respondentCount} responden?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Ya, hapus',
      cancelButtonText: 'Batal',
      customClass: {
        confirmButton: 'swal-error-btn',
        cancelButton: 'swal-cancel-btn',
      },
    });

    if (!result.isConfirmed) return;

    try {
      await distributionAPI.delete(id);
      await Swal.fire({
        title: 'Berhasil!',
        text: 'Distribusi berhasil dihapus.',
        icon: 'success',
        confirmButtonText: 'OK',
        customClass: {
          confirmButton: 'swal-success-btn',
        },
      });
      const teamId = localStorage.getItem('selected_dist_team_id');
      fetchDistributions(teamId);
    } catch (error) {
      await Swal.fire({
        title: 'Gagal!',
        text: error.response?.data?.detail || 'Gagal menghapus distribusi.',
        icon: 'error',
        confirmButtonText: 'Tutup',
        customClass: {
          confirmButton: 'swal-error-btn',
        },
      });
    }
  };

  const handleCopyLink = (link) => {
    navigator.clipboard.writeText(link);
    Swal.fire({
      title: 'Berhasil!',
      text: 'Link disalin ke clipboard',
      icon: 'success',
      timer: 2000,
      showConfirmButton: false,
    });
  };

  //untuk ganti tim maka di hapus dari localstorage data sebelumnya
  const handleChangeTeam = () => {
    localStorage.removeItem('selected_dist_team_id');
    localStorage.removeItem('selected_dist_team_role');
    localStorage.removeItem('selected_dist_team_name');
    navigate('/distributions');
  };

  const getStatusBadge = (status) => {
    const statusConfig = {
      pending: { bg: 'bg-yellow-100', text: 'text-yellow-800', label: 'Pending' },
      sent: { bg: 'bg-blue-100', text: 'text-blue-800', label: 'Terkirim' },
      delivered: { bg: 'bg-green-100', text: 'text-green-800', label: 'Diterima' },
      failed: { bg: 'bg-red-100', text: 'text-red-800', label: 'Gagal' },
    };
    const config = statusConfig[status] || statusConfig.pending;
    return (
      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${config.bg} ${config.text}`}>
        {config.label}
      </span>
    );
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

  const filteredDistributions = distributions.filter(dist => {
    const matchStatus = filterStatus === 'all' || dist.status === filterStatus;
    const matchSearch = 
      dist.survey?.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      dist.respondent_details?.some(rd => 
        rd.respondent?.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        rd.respondent?.email.toLowerCase().includes(searchQuery.toLowerCase())
      );
    return matchStatus && matchSearch;
  });

  const canCreate = userRole === 'manager';
  const canEdit = userRole === 'manager';
  const canDelete = userRole === 'manager';
  const canView = userRole === 'owner' || userRole === 'manager';

  const getRoleBadge = () => {
    if (userRole === 'manager') {
      return { bg: 'bg-blue-100', text: 'text-blue-800', label: 'Manager - Full Access' };
    } else if (userRole === 'owner') {
      return { bg: 'bg-purple-100', text: 'text-purple-800', label: 'Owner - View Only' };
    }
    return { bg: 'bg-gray-100', text: 'text-gray-800', label: 'Unknown' };
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <svg className="animate-spin h-10 w-10 text-indigo-600 mx-auto" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            <p className="mt-4 text-gray-600">Memuat data...</p>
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
                {selectedTeam?.name_team}
              </h2>
              <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${roleBadge.bg} ${roleBadge.text}`}>
                {roleBadge.label}
              </span>
            </div>
            <p className="text-sm text-gray-600 mt-1">
              Owner: {selectedTeam?.owner}
            </p>
          </div>
          <button
            onClick={handleChangeTeam}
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
            <h1 className="text-2xl font-bold text-gray-900">Distribusi Survey</h1>
            <p className="text-gray-600">Kelola distribusi survey private tim Anda</p>
          </div>
          {canCreate && (
            <button
              onClick={() => navigate('/distributions/create')}
              className="inline-flex items-center px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
            >
              <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Buat Distribusi Baru
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg shadow-sm p-4 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <input
            type="text"
            placeholder="Cari survey atau responden..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
          />
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
          >
            <option value="all">Semua Status</option>
            <option value="pending">Pending</option>
            <option value="sent">Terkirim</option>
            <option value="delivered">Diterima</option>
            <option value="failed">Gagal</option>
          </select>
        </div>
      </div>

      {/* Distribution List */}
      {filteredDistributions.length === 0 ? (
        <div className="bg-white rounded-lg shadow-sm p-12 text-center">
          <svg className="mx-auto h-16 w-16 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
          </svg>
          <h3 className="mt-4 text-lg font-medium text-gray-900">Belum ada distribusi</h3>
          <p className="mt-2 text-sm text-gray-500">
            {canCreate ? 'Mulai dengan membuat distribusi survey pertama untuk tim ini' : 'Tidak ada distribusi yang tersedia untuk tim ini'}
          </p>
          {canCreate && (
            <button
              onClick={() => navigate('/distributions/create')}
              className="mt-6 inline-flex items-center px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
            >
              <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Buat Distribusi Baru
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filteredDistributions.map((dist) => (
            <div key={dist.id} className="bg-white rounded-lg shadow-sm hover:shadow-md transition-shadow">
              <div className="p-6">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-3">
                      <h3 className="text-lg font-semibold text-gray-900">
                        {dist.survey?.title}
                      </h3>
                      {getStatusBadge(dist.status)}
                    </div>

                    <div className="flex items-center gap-4 text-sm text-gray-500">
                      <div className="flex items-center">
                        <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                        <span>Dibuat: {formatDate(dist.created_at)}</span>
                      </div>
                      {dist.schedule_date && (
                        <div className="flex items-center">
                          <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                          <span>Jadwal: {formatDate(dist.schedule_date)}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 ml-4">
                    {canView && (
                      <button
                        onClick={() => navigate(`/distributions/${dist.id}`)}
                        className="p-2 text-gray-600 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                        title="Lihat Detail"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                        </svg>
                      </button>
                    )}
                    {canView && dist.respondent_details && dist.respondent_details.length > 0 && (
                      <button
                        onClick={() => {
                          const links = dist.respondent_details.map(rd => 
                            `${rd.respondent?.name}: ${rd.link}`
                          ).join('\n\n');
                          
                          Swal.fire({
                            title: 'Link Distribusi',
                            input: 'textarea',
                            inputValue: links,
                            inputAttributes: {
                              readonly: true,
                              rows: Math.min(dist.respondent_count, 5)
                            },
                            confirmButtonText: 'Salin Semua',
                            customClass: {
                              confirmButton: 'swal-success-btn',
                            },
                          }).then((result) => {
                            if (result.isConfirmed) {
                              navigator.clipboard.writeText(links);
                              Swal.fire('Berhasil!', 'Semua link disalin ke clipboard.', 'success');
                            }
                          });
                        }}
                        className="p-2 text-gray-600 hover:text-cyan-600 hover:bg-cyan-50 rounded-lg transition-colors"
                        title="Salin Link"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.658 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                        </svg>
                      </button>
                    )}
                    {canEdit && (
                      <button
                        onClick={() => navigate(`/distributions/${dist.id}/edit`)}
                        className="p-2 text-gray-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                        title="Edit"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                        </svg>
                      </button>
                    )}
                    {canDelete && (
                      <button
                        onClick={() => handleDelete(dist.id, dist.survey?.title, dist.respondent_count)}
                        className="p-2 text-gray-600 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                        title="Hapus"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </DashboardLayout>
  );
};

export default DistributionList;