import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import DashboardLayout from '../components/DashboardLayout';
import { teamAPI, distributionAPI, respondentAPI, surveyAPI } from '../services/api';
import Swal from 'sweetalert2';

const DistributionEdit = () => {
  const navigate = useNavigate();
  const { id } = useParams();

  const [distribution, setDistribution] = useState(null);
  const [surveys, setSurveys] = useState([]);
  const [respondents, setRespondents] = useState([]);
  const [selectedTeam, setSelectedTeam] = useState(null);
  const [userRole, setUserRole] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [isAllRespondentsSelected, setIsAllRespondentsSelected] = useState(false);

  const [formData, setFormData] = useState({
    survey: '',
    respondents: [],
    schedule_date: ''
  });

  useEffect(() => {
    checkTeamSelection();
  }, []);

  const checkTeamSelection = async () => {
    const teamId = localStorage.getItem('selected_dist_team_id');
    const teamRole = localStorage.getItem('selected_dist_team_role');

    if (!teamId || !teamRole) {
      navigate('/distributions');
      return;
    }

    if (teamRole !== 'manager') {
      navigate('/distributions/list');
      return;
    }

    setUserRole(teamRole);

    try {
      const teamResponse = await teamAPI.getById(teamId);
      setSelectedTeam(teamResponse.data);

      await Promise.all([
        fetchSurveys(teamId),
        fetchRespondents(teamId),
        fetchDistribution(id, teamId),
      ]);
    } catch (error) {
      console.error('Error fetching data:', error);
      Swal.fire('Error', 'Gagal memuat data', 'error');
      setLoading(false);
    }
  };

  const fetchSurveys = async (teamId) => {
    try {
      const response = await surveyAPI.getAll();
      const teamSurveys = response.data.filter(
        (s) => s.team === parseInt(teamId) && 
        s.distribution_type === 'private' &&
        s.status === 'active'
      );
      setSurveys(teamSurveys);
    } catch (error) {
      console.error('Error fetching surveys:', error);
    }
  };

  const fetchRespondents = async (teamId) => {
    try {
      const response = await respondentAPI.getAll();
      const teamRespondents = response.data.filter((r) => r.team === parseInt(teamId));
      setRespondents(teamRespondents);
    } catch (error) {
      console.error('Error fetching respondents:', error);
    }
  };

  const fetchDistribution = async (distId, teamId) => {
    try {
      const response = await distributionAPI.getById(distId);
      const dist = response.data;

      if (dist.survey.team !== parseInt(teamId)) {
        navigate('/distributions/list');
        return;
      }

      setDistribution(dist);
      const respondentIds = dist.respondent_details?.map((rd) => rd.respondent.id.toString()) || [];
      
      // Konversi schedule_date ke format datetime-local tanpa mengubah timezone
      let scheduleDateTime = '';
      if (dist.schedule_date) {
        // Parse tanggal dari server dan format ke datetime-local
        const serverDate = new Date(dist.schedule_date);
        const year = serverDate.getFullYear();
        const month = String(serverDate.getMonth() + 1).padStart(2, '0');
        const day = String(serverDate.getDate()).padStart(2, '0');
        const hours = String(serverDate.getHours()).padStart(2, '0');
        const minutes = String(serverDate.getMinutes()).padStart(2, '0');
        scheduleDateTime = `${year}-${month}-${day}T${hours}:${minutes}`;
      }
      
      setFormData({
        survey: dist.survey.id.toString(),
        respondents: respondentIds,
        schedule_date: scheduleDateTime,
      });

      // Cek apakah semua responden dipilih (akan di-set setelah respondents loaded)
    } catch (error) {
      console.error('Error fetching distribution:', error);
      Swal.fire('Error', 'Distribusi tidak ditemukan', 'error');
      navigate('/distributions/list');
    } finally {
      setLoading(false);
    }
  };

  // Cek apakah semua responden dipilih setelah data dimuat
  useEffect(() => {
    if (respondents.length > 0 && formData.respondents.length > 0) {
      const allIds = respondents.map(r => r.id.toString());
      const isAll = formData.respondents.length === allIds.length && 
                    formData.respondents.every(id => allIds.includes(id));
      setIsAllRespondentsSelected(isAll);
    }
  }, [respondents, formData.respondents]);

  const handleSurveyChange = (e) => {
    setFormData({ ...formData, survey: e.target.value });
  };

  const handleRespondentChange = (e) => {
    const selectedId = e.target.value;
    
    // Jika pilih "all"
    if (selectedId === 'all') {
      const allRespondentIds = respondents.map(r => r.id.toString());
      setFormData({
        ...formData,
        respondents: allRespondentIds
      });
      setIsAllRespondentsSelected(true);
      return;
    }
    
    // Jika pilih individual respondent
    if (selectedId && !formData.respondents.includes(selectedId)) {
      setFormData({
        ...formData,
        respondents: [...formData.respondents, selectedId],
      });
      setIsAllRespondentsSelected(false);
    }
  };

  const removeRespondent = (id) => {
    setFormData({
      ...formData,
      respondents: formData.respondents.filter((r) => r !== id),
    });
    setIsAllRespondentsSelected(false);
  };

  const handleClearSelection = () => {
    setFormData({
      ...formData,
      respondents: []
    });
    setIsAllRespondentsSelected(false);
  };

  const handleScheduleDateChange = (e) => {
    setFormData({ ...formData, schedule_date: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.survey) {
      Swal.fire('Validasi', 'Pilih survey terlebih dahulu', 'warning');
      return;
    }

    if (formData.respondents.length === 0) {
      Swal.fire('Validasi', 'Pilih minimal satu responden', 'warning');
      return;
    }

    setSubmitting(true);

    try {
      const payload = {
        survey_id: parseInt(formData.survey),
        respondents: formData.respondents.map((r) => parseInt(r)),
        schedule_date: formData.schedule_date || null,
      };

      await distributionAPI.update(id, payload);

      await Swal.fire({
        title: 'Berhasil!',
        text: 'Distribusi berhasil diperbarui',
        icon: 'success',
        confirmButtonText: 'OK',
        customClass: {
          confirmButton: 'swal-success-btn',
        },
      });

      navigate('/distributions/list');
    } catch (error) {
      await Swal.fire({
        title: 'Gagal!',
        text: error.response?.data?.detail || 'Gagal memperbarui distribusi',
        icon: 'error',
        confirmButtonText: 'Tutup',
        customClass: {
          confirmButton: 'swal-error-btn',
        },
      });
    } finally {
      setSubmitting(false);
    }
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

  const selectedRespondentsList = respondents.filter((r) =>
    formData.respondents.includes(r.id.toString())
  );

  return (
    <DashboardLayout>
      <div className="max-w-2xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Edit Distribusi</h1>
          <p className="mt-2 text-gray-600">Tim: {selectedTeam?.name_team}</p>
        </div>

        <form onSubmit={handleSubmit} className="bg-white rounded-lg shadow-sm p-6">
          {/* Survey Selection */}
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Survey <span className="text-red-500">*</span>
            </label>
            <select
              value={formData.survey}
              onChange={handleSurveyChange}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
            >
              <option value="">Pilih Survey Private...</option>
              {surveys.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>
          </div>

          {/* Respondents Selection */}
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Tambahkan Responden <span className="text-red-500">*</span>
            </label>
            <select
              onChange={handleRespondentChange}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
              value=""
            >
              <option value="">Pilih Responden...</option>
              {respondents.length > 0 && (
                <option value="all" className="font-semibold bg-indigo-50">
                  ✓ Pilih Semua Responden ({respondents.length})
                </option>
              )}
              <option disabled>──────────</option>
              {respondents.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} ({r.email})
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-gray-500">
              Pilih responden satu per satu atau pilih "Pilih Semua Responden"
            </p>
          </div>

          {/* Selection Summary */}
          {formData.respondents.length > 0 && (
            <div className="mb-6">
              {isAllRespondentsSelected ? (
                // Tampilan untuk "Semua Responden"
                <div className="p-4 bg-indigo-50 border border-indigo-200 rounded-lg">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-indigo-600 rounded-lg">
                        <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                        </svg>
                      </div>
                      <div>
                        <p className="font-semibold text-indigo-900">Semua Responden Dipilih</p>
                        <p className="text-sm text-indigo-700">
                          Total {formData.respondents.length} responden akan menerima survey
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleClearSelection}
                      className="px-3 py-2 text-sm bg-white text-indigo-600 border border-indigo-300 rounded-lg hover:bg-indigo-50 transition-colors"
                    >
                      Ubah Pilihan
                    </button>
                  </div>
                </div>
              ) : (
                // Tampilan untuk responden individual
                <>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-sm font-medium text-gray-700">
                      Responden Terpilih ({formData.respondents.length})
                    </label>
                    <button
                      type="button"
                      onClick={handleClearSelection}
                      className="text-xs px-3 py-1 text-red-600 hover:text-red-700 hover:bg-red-50 rounded transition-colors"
                    >
                      Hapus Semua
                    </button>
                  </div>
                  <div className="space-y-2 bg-gray-50 p-4 rounded-lg max-h-64 overflow-y-auto">
                    {selectedRespondentsList.map((r) => (
                      <div
                        key={r.id}
                        className="flex items-center justify-between bg-white p-3 rounded-lg border border-gray-200"
                      >
                        <div>
                          <p className="font-medium text-gray-900">{r.name}</p>
                          <p className="text-xs text-gray-600">{r.email}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeRespondent(r.id.toString())}
                          className="p-1 text-red-600 hover:text-red-700 hover:bg-red-50 rounded transition-colors"
                        >
                          <svg
                            className="w-5 h-5"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M6 18L18 6M6 6l12 12"
                            />
                          </svg>
                        </button>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {/* Schedule Date */}
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Jadwal Pengiriman (Opsional)
            </label>
            <input
              type="datetime-local"
              value={formData.schedule_date}
              onChange={handleScheduleDateChange}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
            />
            <p className="mt-1 text-xs text-gray-500">
              Kosongkan untuk mengirim langsung
            </p>
          </div>

          {/* Info Box */}
          <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
            <p className="text-sm text-blue-800">
              <strong>Catatan:</strong> Perubahan pada daftar responden akan menambah atau mengurangi responden dari distribusi ini.
            </p>
          </div>

          <div className="flex gap-3">
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 inline-flex items-center justify-center px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed font-medium"
            >
              {submitting ? (
                <>
                  <svg
                    className="animate-spin h-5 w-5 mr-2"
                    fill="none"
                    viewBox="0 0 24 24"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    ></circle>
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 
                      5.291A7.962 7.962 0 014 12H0c0 3.042 
                      1.135 5.824 3 7.938l3-2.647z"
                    ></path>
                  </svg>
                  Menyimpan...
                </>
              ) : (
                <>
                  <svg
                    className="w-5 h-5 mr-2"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M5 13l4 4L19 7"
                    />
                  </svg>
                  Simpan Perubahan
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => navigate('/distributions/list')}
              className="flex-1 inline-flex items-center justify-center px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors font-medium"
            >
              Batal
            </button>
          </div>
        </form>
      </div>
    </DashboardLayout>
  );
};

export default DistributionEdit;