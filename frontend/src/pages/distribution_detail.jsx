import { useState, useEffect } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import DashboardLayout from '../components/DashboardLayout';
import { teamAPI, distributionAPI } from '../services/api';
import Swal from 'sweetalert2';

const DistributionDetail = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const [distribution, setDistribution] = useState(null);
  const [selectedTeam, setSelectedTeam] = useState(null);
  const [userRole, setUserRole] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    checkTeamSelection();
  }, []);

  //mengambil data dari localstorage
  const checkTeamSelection = async () => {
    const teamId = localStorage.getItem('selected_dist_team_id');
    const teamRole = localStorage.getItem('selected_dist_team_role');

    //jika tidak ada id team atau role team
    if (!teamId || !teamRole) {
      navigate('/distributions');
      return;
    }

    //jika ada maka di simpan ke state
    setUserRole(teamRole);

    try {
      //ambil data tim dari api
      const teamResponse = await teamAPI.getById(teamId);
      setSelectedTeam(teamResponse.data); //simpan ke state
      fetchDistribution(id, teamId);
    } catch (error) {
      console.error('Error fetching team:', error);
      setLoading(false);
    }
  };

  //mengambil data distribution dari lewat api
  const fetchDistribution = async (distId, teamId) => {
    try {
      const response = await distributionAPI.getById(distId);
      const dist = response.data;
      
      //cek apakah distribution merupakan milik tim itu
      if (dist.survey.team !== parseInt(teamId)) {
        navigate('/distributions/list');
        return;
      }

      setDistribution(dist);
    } catch (error) {
      console.error('Error fetching distribution:', error);
      Swal.fire('Error', 'Distribusi tidak ditemukan', 'error');
      navigate('/distributions/list');
    } finally {
      setLoading(false);
    }
  };

  //fungsi untuk menyalin link ke clipboard
  const handleCopyLink = (link) => {
    navigator.clipboard.writeText(link); //menggunakan api clipboard browser
    Swal.fire({
      title: 'Berhasil!',
      text: 'Link disalin ke clipboard',
      icon: 'success',
      timer: 2000,
      showConfirmButton: false,
    });
  };

  const getStatusBadge = (status) => {
    const statusConfig = {
      pending: { bg: 'bg-yellow-100', text: 'text-yellow-800', label: 'Pending' },
      sent: { bg: 'bg-blue-100', text: 'text-blue-800', label: 'Terkirim' },
      delivered: { bg: 'bg-green-100', text: 'text-green-800', label: 'Diterima' },
      completed: { bg: 'bg-purple-100', text: 'text-purple-800', label: 'Selesai' },
      failed: { bg: 'bg-red-100', text: 'text-red-800', label: 'Gagal' },
    };
    const config = statusConfig[status] || statusConfig.pending;
    return (
      <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${config.bg} ${config.text}`}>
        {config.label}
      </span>
    );
  };

  //fungsi untuk memformat tanggal ke format lokal indo
  const formatDate = (dateString) => {
    if (!dateString) return '-';
    const date = new Date(dateString);
    return date.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">Memuat data...</p>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  if (!distribution) {
    return (
      <DashboardLayout>
        <div className="text-center py-12">
          <h2 className="text-xl font-semibold text-gray-900">Distribusi tidak ditemukan</h2>
          <button
            onClick={() => navigate('/distributions/list')}
            className="mt-4 inline-flex items-center px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
          >
            Kembali ke List
          </button>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="max-w-4xl mx-auto">
        <Link
          to="/distributions/list"
          className="inline-flex items-center text-gray-600 hover:text-gray-900 mb-3"
        >
          <svg className="w-5 h-5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          Kembali ke Daftar Distribusi
        </Link>
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">
              {distribution.survey?.title}
            </h1>
            <p className="mt-2 text-gray-600">Tim: {selectedTeam?.name_team}</p>
          </div>
        </div>

        {/* Status Info */}
        <div className="mb-6 bg-white rounded-lg shadow-sm p-6 border-l-4 border-indigo-500">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 mb-2">Status Distribusi</p>
              <div className="flex items-center gap-3">
                {getStatusBadge(distribution.status)}
                <span className="text-gray-600">
                  Dibuat: <strong>{formatDate(distribution.created_at)}</strong>
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Distribution Info */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
          {/* Survey Info */}
          <div className="bg-white rounded-lg shadow-sm p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Informasi Survey</h2>
            <div className="space-y-3">
              <div>
                <p className="text-sm text-gray-600">Judul Survey</p>
                <p className="text-lg font-medium text-gray-900">{distribution.survey?.title}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Deskripsi</p>
                <p className="text-gray-900">{distribution.survey?.description || '-'}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Tanggal Mulai - Selesai</p>
                <p className="text-gray-900">
                  {formatDate(distribution.survey?.start_date)} s/d {formatDate(distribution.survey?.end_date)}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Total Pertanyaan</p>
                <p className="text-gray-900 font-medium">{distribution.survey?.questions?.length || 0} Pertanyaan</p>
              </div>
            </div>
          </div>

          {/* Schedule Info */}
          <div className="bg-white rounded-lg shadow-sm p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Informasi Jadwal</h2>
            <div className="space-y-3">
              <div>
                <p className="text-sm text-gray-600">Jadwal Pengiriman</p>
                <p className="text-lg font-medium text-gray-900">
                  {distribution.schedule_date ? formatDate(distribution.schedule_date) : 'Langsung Kirim'}
                </p>
              </div>
              {distribution.sent_at && (
                <div>
                  <p className="text-sm text-gray-600">Terkirim Pada</p>
                  <p className="text-gray-900">{formatDate(distribution.sent_at)}</p>
                </div>
              )}
              <div>
                <p className="text-sm text-gray-600">Total Responden</p>
                <p className="text-2xl font-bold text-indigo-600">{distribution.respondent_count}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Respondents List */}
        <div className="bg-white rounded-lg shadow-sm p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">
            Daftar Responden ({distribution.respondent_count})
          </h2>
          
          {distribution.respondent_details && distribution.respondent_details.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-200">
                    <th className="text-left py-3 px-4 text-sm font-semibold text-gray-900">No</th>
                    <th className="text-left py-3 px-4 text-sm font-semibold text-gray-900">Nama Responden</th>
                    <th className="text-left py-3 px-4 text-sm font-semibold text-gray-900">Email</th>
                    <th className="text-left py-3 px-4 text-sm font-semibold text-gray-900">Status</th>
                    <th className="text-left py-3 px-4 text-sm font-semibold text-gray-900">Terkirim Pada</th>
                    <th className="text-center py-3 px-4 text-sm font-semibold text-gray-900">Link</th>
                  </tr>
                </thead>
                <tbody>
                  {distribution.respondent_details.map((rd, idx) => (
                    <tr key={rd.id} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="py-3 px-4 text-sm text-gray-900">{idx + 1}</td>
                      <td className="py-3 px-4 text-sm text-gray-900 font-medium">{rd.respondent?.name}</td>
                      <td className="py-3 px-4 text-sm text-gray-600">{rd.respondent?.email}</td>
                      <td className="py-3 px-4 text-sm">
                        {rd.status === 'sent' && (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                            Terkirim
                          </span>
                        )}
                        {rd.status === 'delivered' && (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                            Diterima
                          </span>
                        )}
                        {rd.status === 'pending' && (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">
                            Pending
                          </span>
                        )}
                        {rd.status === 'completed' && (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-purple-100 text-purple-800">
                            ✓ Selesai
                          </span>
                        )}
                        {rd.status === 'failed' && (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
                            Gagal
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-sm text-gray-600">
                        {rd.sent_at ? formatDate(rd.sent_at) : '-'}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <button
                          onClick={() => handleCopyLink(rd.link)}
                          className="p-2 text-gray-600 hover:text-cyan-600 hover:bg-cyan-50 rounded-lg transition-colors inline-flex"
                          title="Salin Link"
                        >
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.658 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                          </svg>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-center py-8">
              <p className="text-gray-600">Tidak ada responden</p>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
};

export default DistributionDetail;