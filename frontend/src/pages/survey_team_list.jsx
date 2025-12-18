import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import DashboardLayout from '../components/DashboardLayout';
import { surveyAPI, teamAPI } from '../services/api';
import Swal from 'sweetalert2';

const SurveyList = () => {
  const navigate = useNavigate(); //redirect ke halaman yang lain
  const [surveys, setSurveys] = useState([]); //untuk menyimpan survey
  const [loading, setLoading] = useState(true); //untuk loading
  const [filterStatus, setFilterStatus] = useState('all'); //membuat filter survei berdasarkan status
  const [searchQuery, setSearchQuery] = useState(''); //menyimpan input pencarian
  const [message, setMessage] = useState({ type: '', text: '' }); //notifikasi sukses/ gagal
  const [selectedTeam, setSelectedTeam] = useState(null); //menyimpan tim yang sedang di pilih
  const [userRole, setUserRole] = useState(null); //menyimpan role user di tim

  useEffect(() => { 
    checkTeamSelection(); //saat komponen dijalankan first time, cek apakah user sudah pilih tim 
  }, []);

  const checkTeamSelection = async () => { //fungsi untuk cek apakah user sudah memilih tim di localstorage
    const teamId = localStorage.getItem('selected_team_id'); //ambil id tim
    const teamRole = localStorage.getItem('selected_team_role'); //ambil role user di tim tersebut
    const teamName = localStorage.getItem('selected_team_name'); //ambil nama tim

    if (!teamId || !teamRole) { //jika belum memilih tim
      // Redirect ke team selection jika belum pilih tim
      navigate('/surveys');
      return;
    }

    // Cek apakah role adalah integrator
    if (teamRole === 'integrator') {
      // Redirect ke forbidden page
      navigate('/forbidden');
      return;
    }

    setUserRole(teamRole); //simpan role user ke state
    console.log('Role dari localStorage:', teamRole);

    // Fetch team detail
    try {
      const teamResponse = await teamAPI.getById(teamId); //ambil data tim berdasarkan id
      setSelectedTeam(teamResponse.data); //simpan data tim ke state
      fetchSurveys(teamId); //lanjut mengambil daftar survey tim tersebut
    } catch (error) {
      console.error('Error fetching team:', error); //tampilkan eror jika gagal
      setMessage({ type: 'error', text: 'Gagal memuat data tim' });
      setLoading(false); //matikan loading
    }
  };

  const fetchSurveys = async (teamId) => { //fungsi untuk mengambil daftar survey berdasarkan id tim
    try {
      const response = await surveyAPI.getAll();
      // Filter surveys by team
      const teamSurveys = response.data.filter( //ambil survey yang hanya milik tim tersebut
        survey => survey.team === parseInt(teamId)
      );
      setSurveys(teamSurveys); //simpan survey ke state
    } catch (error) {
      console.error('Error fetching surveys:', error); //jika eror tampilkan di console
      setMessage({ type: 'error', text: 'Gagal memuat data survey' }); //tampilkan pesan eror
    } finally {
      setLoading(false); //matikan loading
    }
  };

  //fungsi menghapus survey
  const handleDelete = async (id, title) => {
    const confirmResult = await Swal.fire({
      title: 'Hapus Survey?',
      text: `Apakah Anda yakin ingin menghapus survey "${title}"?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Ya, hapus',
      cancelButtonText: 'Batal',
      customClass: {
        confirmButton: 'swal-error-btn',
        cancelButton: 'swal-cancel-btn',
      },
    });

    if (!confirmResult.isConfirmed) return;

    try {
      await surveyAPI.delete(id); //memanggil api
      await Swal.fire({
        title: 'Berhasil!',
        text: 'Survey berhasil dihapus.',
        icon: 'success',
        confirmButtonText: 'OK',
        customClass: {
          confirmButton: 'swal-success-btn',
        },
      });
      const teamId = localStorage.getItem('selected_team_id'); //ambil id tim buat refresh data
      fetchSurveys(teamId); //ambil ulang daftar survey setelah di hapus
    } catch (error) {
      await Swal.fire({
        title: 'Gagal!',
        text: error.response?.data?.detail || 'Gagal menghapus survey.',
        icon: 'error',
        confirmButtonText: 'Tutup',
        customClass: {
          confirmButton: 'swal-error-btn',
        },
      });
      console.error('Error deleting survey:', error)
    }
  };

  //fungsi untuk duplikasi survey
  const handleDuplicate = async (id) => {
    const confirmResult = await Swal.fire({
      title: 'Duplikasi Survey?',
      text: 'Apakah Anda yakin ingin menduplikasi survey ini?',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Ya, duplikasi',
      cancelButtonText: 'Batal',
      customClass: {
        confirmButton: 'swal-success-btn',
        cancelButton: 'swal-cancel-btn',
      },
    });

    if (!confirmResult.isConfirmed) return;

    try {
      await surveyAPI.duplicate(id); //memanggil api
      await Swal.fire({
        title: 'Berhasil!',
        text: 'Survey berhasil diduplikasi.',
        icon: 'success',
        confirmButtonText: 'OK',
        customClass: {
          confirmButton: 'swal-success-btn',
        },
      });
      const teamId = localStorage.getItem('selected_team_id'); //ambil ulang survey setelah duplikasi
      fetchSurveys(teamId);
    } catch (error) {
      console.error('Error duplicating survey:', error);

      await Swal.fire({
        title: 'Gagal!',
        text: error.response?.data?.detail || 'Gagal menduplikasi survey.',
        icon: 'error',
        confirmButtonText: 'Tutup',
        customClass: {
          confirmButton: 'swal-error-btn',
        },
      });
    }
  };

  // Tambahkan fungsi ini setelah fungsi handleDuplicate
  const handleCopyPublicLink = (surveyId) => {
    const publicLink = `${window.location.origin}/survey/public/${surveyId}`;
    navigator.clipboard.writeText(publicLink);
    
    Swal.fire({
      title: 'Berhasil!',
      text: 'Link survey public disalin ke clipboard',
      icon: 'success',
      timer: 2000,
      showConfirmButton: false,
    });
  };

  const handleSharePublicLink = (surveyId, surveyTitle) => {
    const publicLink = `${window.location.origin}/respond/public/${surveyId}`;
    
    Swal.fire({
      title: 'Link Survey Public',
      html: `
        <div class="text-left">
          <p class="mb-3 text-gray-600">Bagikan link ini kepada siapa saja untuk mengisi survey:</p>
          <input 
            type="text" 
            value="${publicLink}" 
            readonly 
            class="w-full p-2 border border-gray-300 rounded-lg mb-3 text-sm"
            id="public-link-input"
          />
          <p class="text-xs text-gray-500">Siapa saja yang memiliki link ini dapat mengisi survey.</p>
        </div>
      `,
      confirmButtonText: 'Salin Link',
      showCancelButton: true,
      cancelButtonText: 'Tutup',
      customClass: {
        confirmButton: 'swal-success-btn',
        cancelButton: 'swal-cancel-btn',
      },
      didOpen: () => {
        // Auto select text saat modal dibuka
        const input = document.getElementById('public-link-input');
        input.select();
      }
    }).then((result) => {
      if (result.isConfirmed) {
        navigator.clipboard.writeText(publicLink);
        Swal.fire('Berhasil!', 'Link disalin ke clipboard', 'success');
      }
    });
  };

  //fungsi untuk ganti tim
  const handleChangeTeam = () => {
    // hapus tim
    localStorage.removeItem('selected_team_id');
    localStorage.removeItem('selected_team_role');
    localStorage.removeItem('selected_team_name');
    navigate('/surveys');
  };

  //fungsi untuk menampilkan badge status survey
  const getStatusBadge = (status) => {
    const statusConfig = {
      draft: { bg: 'bg-gray-100', text: 'text-gray-800', label: 'Draft' },
      active: { bg: 'bg-green-100', text: 'text-green-800', label: 'Aktif' },
      closed: { bg: 'bg-red-100', text: 'text-red-800', label: 'Ditutup' },
    };
    const config = statusConfig[status] || statusConfig.draft; //jika status tidak dikenal, pakai default draft
    return (
      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${config.bg} ${config.text}`}>
        {config.label}
      </span>
    );
  };

  const getDistributionBadge = (type) => { //fungsi untuk menampilkan jenis distribusi survey
    const isPublic = type === 'public'; //cek apakah survey public atau private
    return (
      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
        isPublic ? 'bg-blue-100 text-blue-800' : 'bg-purple-100 text-purple-800'
      }`}>
        {isPublic ? 'Public' : 'Private'}
      </span>
    );
  };

  const formatDate = (dateString) => { //fungsi untuk format tanggal ke format lokal indonesia
    if (!dateString) return '-'; //jika tanggal kosong maka tampilkan -
    const date = new Date(dateString); //ubah string ke object date
    return date.toLocaleDateString('id-ID', {  //format ke tanggal indonesia
      day: 'numeric', 
      month: 'short', 
      year: 'numeric' 
    });
  };

  const filteredSurveys = surveys.filter(survey => { //filter survey berdasarkan status & pencarian
    const matchStatus = filterStatus === 'all' || survey.status === filterStatus;
    const matchSearch = survey.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                       survey.description?.toLowerCase().includes(searchQuery.toLowerCase());
    return matchStatus && matchSearch; //hanya tampilkan survey yang sesuai dengan filter dan search
  });

  // Role-based permissions
  const canCreate = userRole === 'manager';
  const canEdit = userRole === 'manager';
  const canDelete = userRole === 'manager';
  const canDuplicate = userRole === 'manager';
  const canView = userRole === 'owner' || userRole === 'manager';
 
  //fungsi untuk menampilkan badge berdasarkan role user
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
            <h1 className="text-2xl font-bold text-gray-900">Survey</h1>
            <p className="text-gray-600">Kelola survey tim Anda</p>
          </div>
          {canCreate && (
            <button
              onClick={() => navigate('/surveys/create')}
              className="inline-flex items-center px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
            >
              <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Buat Survey Baru
            </button>
          )}
        </div>
      </div>

      {/* Message Alert */}
      {message.text && (
        <div className={`mb-6 px-4 py-3 rounded-lg ${
          message.type === 'success' 
            ? 'bg-green-50 border border-green-200 text-green-700' 
            : 'bg-red-50 border border-red-200 text-red-700'
        }`}>
          <div className="flex items-center justify-between">
            <span>{message.text}</span>
            <button onClick={() => setMessage({ type: '', text: '' })} className="text-gray-500 hover:text-gray-700">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="bg-white rounded-lg shadow-sm p-4 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <input
            type="text"
            placeholder="Cari survey..."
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
            <option value="draft">Draft</option>
            <option value="active">Aktif</option>
            <option value="closed">Ditutup</option>
          </select>
        </div>
      </div>

      {/* Survey List */}
      {filteredSurveys.length === 0 ? (
        <div className="bg-white rounded-lg shadow-sm p-12 text-center">
          <svg className="mx-auto h-16 w-16 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
          <h3 className="mt-4 text-lg font-medium text-gray-900">Belum ada survey</h3>
          <p className="mt-2 text-sm text-gray-500">
            {canCreate ? 'Mulai dengan membuat survey pertama untuk tim ini' : 'Tidak ada survey yang tersedia untuk tim ini'}
          </p>
          {canCreate && (
            <button
              onClick={() => navigate('/surveys/create')}
              className="mt-6 inline-flex items-center px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
            >
              <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Buat Survey Baru
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filteredSurveys.map((survey) => (
            <div key={survey.id} className="bg-white rounded-lg shadow-sm hover:shadow-md transition-shadow">
              <div className="p-6">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <h3 className="text-lg font-semibold text-gray-900">{survey.title}</h3>
                      {getStatusBadge(survey.status)}
                      {getDistributionBadge(survey.distribution_type)}
                    </div>
                    {survey.description && (
                      <p className="text-sm text-gray-600 mb-3">{survey.description}</p>
                    )}
                    <div className="flex items-center gap-4 text-sm text-gray-500">
                      <div className="flex items-center">
                        <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                        <span>Mulai: {formatDate(survey.start_date)}</span>
                      </div>
                      <div className="flex items-center">
                        <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                        <span>Selesai: {formatDate(survey.end_date)}</span>
                      </div>
                      <div className="flex items-center">
                        <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                        </svg>
                        <span>{survey.questions?.length || 0} Pertanyaan</span>
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 ml-4">
                    {canView && (
                      <button
                        onClick={() => navigate(`/surveys/${survey.id}`)}
                        className="p-2 text-gray-600 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                        title="Lihat Detail"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                        </svg>
                      </button>
                    )}
                    {/* Tombol Share untuk Public Survey */}
                    {survey.distribution_type === 'public' && (
                      <button
                        onClick={() => handleSharePublicLink(survey.id, survey.title)}
                        className="p-2 text-gray-600 hover:text-cyan-600 hover:bg-cyan-50 rounded-lg transition-colors"
                        title="Share Link Public"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
                        </svg>
                      </button>
                    )}
                    {canEdit && (
                      <button
                        onClick={() => navigate(`/surveys/${survey.id}/edit`)}
                        className="p-2 text-gray-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                        title="Edit"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                        </svg>
                      </button>
                    )}
                    {canDuplicate && (
                      <button
                        onClick={() => handleDuplicate(survey.id)}
                        className="p-2 text-gray-600 hover:text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                        title="Duplikat"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                        </svg>
                      </button>
                    )}
                    {canDelete && (
                      <button
                        onClick={() => handleDelete(survey.id, survey.title)}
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

export default SurveyList;