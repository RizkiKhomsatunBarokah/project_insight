import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import DashboardLayout from '../components/DashboardLayout';
import { surveyAPI, responseAPI, questionAPI, respondentAPI } from '../services/api';
import Swal from 'sweetalert2';

const ResponseSurvey = () => {
  const navigate = useNavigate();
  const { surveyId } = useParams();
  const [survey, setSurvey] = useState(null);
  const [responses, setResponses] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedResponse, setSelectedResponse] = useState(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [userRole, setUserRole] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterDate, setFilterDate] = useState('all');
  const [exportLoading, setExportLoading] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false)

  useEffect(() => {
    checkAccess();
  }, [surveyId]);

  const checkAccess = async () => {
    //ambil data dari local
    const teamRole = localStorage.getItem('selected_response_team_role');
    const teamId = localStorage.getItem('selected_response_team_id');

    //jika user yang login tidak memiliki tim atau role
    if (!teamRole || !teamId) {
      navigate('/responses');
      return;
    }

    setUserRole(teamRole); //simpan ke state
    await fetchData();
  };

  const fetchData = async () => {
    try {
      setLoading(true);

      //ambil survey detail
      const surveyResponse = await surveyAPI.getById(surveyId);
      setSurvey(surveyResponse.data); //simpan ke state

      // ambil questions
      const questionsResponse = await questionAPI.getAll();
      const surveyQuestions = questionsResponse.data.filter(
        q => q.survey === parseInt(surveyId)
      );
      setQuestions(surveyQuestions);//simpan ke state

      //ambil data responses
      const responsesResponse = await responseAPI.getAll();
      console.log(responsesResponse.data); 
      const surveyResponses = responsesResponse.data.filter(
        r => r.survey === parseInt(surveyId)
      );
      setResponses(surveyResponses); //simpan ke state

    } catch (error) {
      console.error('Error fetching data:', error);
      Swal.fire({
        title: 'Error!',
        text: 'Gagal memuat data response',
        icon: 'error',
        confirmButtonText: 'Tutup',
        customClass: { confirmButton: 'swal-error-btn' }
      });
    } finally {
      setLoading(false);
    }
  };

  const handleViewDetail = (response) => {
    setSelectedResponse(response);
    setShowDetailModal(true);
  };

  const handleDeleteResponse = async (responseId) => {
    if (userRole !== 'manager') {
      Swal.fire({
        title: 'Akses Ditolak',
        text: 'Hanya Manager yang dapat menghapus response',
        icon: 'warning',
        confirmButtonText: 'Tutup',
        customClass: { confirmButton: 'swal-error-btn' }
      });
      return;
    }

    const result = await Swal.fire({
      title: 'Hapus Response?',
      text: 'Response yang dihapus tidak dapat dikembalikan',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Ya, hapus',
      cancelButtonText: 'Batal',
      customClass: {
        confirmButton: 'swal-error-btn',
        cancelButton: 'swal-cancel-btn'
      }
    });

    if (result.isConfirmed) {
      try {
        await responseAPI.delete(responseId);
        await Swal.fire({
          title: 'Berhasil!',
          text: 'Response berhasil dihapus',
          icon: 'success',
          confirmButtonText: 'Tutup',
          customClass: { confirmButton: 'swal-success-btn' }
        });
        fetchData();
      } catch (error) {
        console.error('Error deleting response:', error);

        const errorMessage =
          error.response?.data?.detail ||
          error.response?.data?.error ||
          error.response?.data?.message ||
          'Gagal menghapus response';

        Swal.fire({
          title: 'Gagal!',
          text: errorMessage,
          icon: 'error',
          confirmButtonText: 'Tutup',
          customClass: { confirmButton: 'swal-error-btn' }
        });
      }
    }
  };

  const handleBack = () => {
    navigate('/responses/surveys');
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

  const getQuestionText = (questionId) => {
    const question = questions.find(q => q.id === questionId);
    return question ? question.question_text : 'Pertanyaan tidak ditemukan';
  };

  const getAnswerDisplay = (answer) => {
    if (answer.selected_options && answer.selected_options.length > 0) {
      return answer.selected_options.map(opt => opt.option_text).join(', ');
    }
    return answer.answer_value || '-';
  };

  const getRespondentDisplay = (response) => {
    if (response.respondent_name) {
        return response.respondent_name;
    }
    if (response.respondent){
        return `Respondent #${response.respondent}`;
    }
    return 'Anonymous';
  };

  // Filter responses
  const filteredResponses = responses.filter(response => {
    const respondentDisplay = getRespondentDisplay(response);
    const matchSearch = searchQuery === '' || 
      respondentDisplay.toLowerCase().includes(searchQuery.toLowerCase());
    
    let matchDate = true;
    if (filterDate !== 'all') {
      const responseDate = new Date(response.submitted_at);
      const today = new Date();
      const diffTime = Math.abs(today - responseDate);
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      
      if (filterDate === 'today') matchDate = diffDays === 0;
      else if (filterDate === 'week') matchDate = diffDays <= 7;
      else if (filterDate === 'month') matchDate = diffDays <= 30;
    }

    return matchSearch && matchDate;
  });

  const canDelete = userRole === 'manager';

  const handleExport = async (exportType) => {
    if (userRole !== 'owner' && userRole !== 'manager') {
      Swal.fire({
        title: 'Akses Ditolak',
        text: 'Hanya Owner atau Manager yang dapat export data',
        icon: 'warning',
        confirmButtonText: 'Tutup',
        customClass: { confirmButton: 'swal-error-btn' }
      });
      return;
    }

    setExportLoading(true);
    setShowExportMenu(false);

    try {
      const response = await responseAPI.export(surveyId, exportType);
      
      if (exportType === 'json') {
        // Handle JSON export
        const jsonStr = JSON.stringify(response.data, null, 2);
        const blob = new Blob([jsonStr], { type: 'application/json' });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `survey_${surveyId}_responses.json`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);
      } else {
        // Handle CSV and PDF export (blob)
        const blob = new Blob([response.data], {
          type: exportType === 'csv' ? 'text/csv' : 'application/pdf'
        });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `survey_${surveyId}_responses.${exportType}`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);
      }

      await Swal.fire({
        title: 'Berhasil!',
        text: `Data berhasil diexport sebagai ${exportType.toUpperCase()}`,
        icon: 'success',
        confirmButtonText: 'OK',
        customClass: { confirmButton: 'swal-success-btn' }
      });

    } catch (error) {
      console.error('Error exporting data:', error);

      let errorMessage = 'Gagal export data';

      if (error.response?.data) {
        const responseData = error.response.data;
        
        // Jika response data adalah Blob (untuk CSV/PDF error), parse dulu
        if (responseData instanceof Blob) {
          try {
            const text = await responseData.text();
            const errorJson = JSON.parse(text);
            errorMessage = errorJson.detail || errorJson.error || errorJson.message || errorMessage;
          } catch (parseError) {
            console.error('Error parsing blob:', parseError);
            errorMessage = error.response.status === 403 
              ? 'Akses tidak diizinkan untuk export format ini' 
              : 'Gagal export data';
          }
        } else {
          // Response data sudah berupa object (untuk JSON error)
          errorMessage = responseData.detail || 
                        responseData.error || 
                        responseData.message || 
                        (error.response.status === 403 ? 'Akses tidak diizinkan untuk export format ini' : 'Gagal export data');
        }
      } else if (error.request) {
        errorMessage = 'Tidak dapat terhubung ke server';
      }

      Swal.fire({
        title: 'Gagal!',
        text: errorMessage,
        icon: 'error',
        confirmButtonText: 'Tutup',
        customClass: { confirmButton: 'swal-error-btn' }
      });
    } finally {
      setExportLoading(false);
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

  return (
    <DashboardLayout>
      {/* Header */}
      <div className="mb-6">
        <button
          onClick={handleBack}
          className="inline-flex items-center text-gray-600 hover:text-gray-900 mb-4"
        >
          <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          Kembali ke Daftar Survey
        </button>

        <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
          <div className="flex items-start justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">{survey?.title}</h1>
              {survey?.description && (
                <p className="text-gray-600 mt-2">{survey.description}</p>
              )}
              <div className="flex items-center gap-4 mt-4 text-sm text-gray-500">
                <div className="flex items-center">
                  <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                  </svg>
                  <span>{questions.length} Pertanyaan</span>
                </div>
                <div className="flex items-center">
                  <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                  </svg>
                  <span>{responses.length} Response</span>
                </div>
                {survey?.is_private && (
                  <div className="flex items-center">
                    <span className="inline-block px-2 py-1 bg-indigo-100 text-indigo-700 text-xs font-medium rounded">
                      Private
                    </span>
                  </div>
                )}
              </div>
            </div>
            <div className="text-right">
              <div className="text-3xl font-bold text-indigo-600">{responses.length}</div>
              <div className="text-sm text-gray-600">Total Response</div>
            </div>
            {/* Export Button */}
              {(userRole === 'owner' || userRole === 'manager') && responses.length > 0 && (
                <div className="relative">
                  <button
                    onClick={() => setShowExportMenu(!showExportMenu)}
                    disabled={exportLoading}
                    className="inline-flex items-center px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-green-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
                  >
                    {exportLoading ? (
                      <>
                        <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                        Exporting...
                      </>
                    ) : (
                      <>
                        <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                        Export Data
                        <svg className="w-4 h-4 ml-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                        </svg>
                      </>
                    )}
                  </button>
                  {/* Export Menu Dropdown */}
                  {showExportMenu && (
                    <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg border border-gray-200 z-10">
                      <div className="py-1">
                        <button
                          onClick={() => handleExport('csv')}
                          className="flex items-center w-full px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                        >
                          <svg className="w-4 h-4 mr-3 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                          </svg>
                          Export as CSV
                        </button>
                        <button
                          onClick={() => handleExport('json')}
                          className="flex items-center w-full px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                        >
                          <svg className="w-4 h-4 mr-3 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
                          </svg>
                          Export as JSON
                        </button>
                        <button
                          onClick={() => handleExport('pdf')}
                          className="flex items-center w-full px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                        >
                          <svg className="w-4 h-4 mr-3 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                          </svg>
                          Export as PDF
                        </button>
                      </div>
                    </div>
                    )}
                </div>
              )}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg shadow-sm p-4 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <input
            type="text"
            placeholder={survey?.is_private ? "Cari berdasarkan nama respondent..." : "Cari respondent..."}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
          />
          <select
            value={filterDate}
            onChange={(e) => setFilterDate(e.target.value)}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
          >
            <option value="all">Semua Waktu</option>
            <option value="today">Hari Ini</option>
            <option value="week">7 Hari Terakhir</option>
            <option value="month">30 Hari Terakhir</option>
          </select>
        </div>
      </div>

      {/* Responses List */}
      {filteredResponses.length === 0 ? (
        <div className="bg-white rounded-lg shadow-sm p-12 text-center">
          <svg className="mx-auto h-16 w-16 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
          <h3 className="mt-4 text-lg font-medium text-gray-900">Belum ada response</h3>
          <p className="mt-2 text-sm text-gray-500">
            Belum ada responden yang mengisi survey ini
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    {survey?.is_private ? 'Nama Respondent' : 'Respondent'}
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Waktu Submit
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Jumlah Jawaban
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {filteredResponses.map((response) => (
                  <tr key={response.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900">
                        {getRespondentDisplay(response)}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-500">
                        {formatDate(response.submitted_at)}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900">
                        {response.answers?.length || 0} jawaban
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => handleViewDetail(response)}
                          className="text-indigo-600 hover:text-indigo-900"
                          title="Lihat Detail"
                        >
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                          </svg>
                        </button>
                        {canDelete && (
                          <button
                            onClick={() => handleDeleteResponse(response.id)}
                            className="text-red-600 hover:text-red-900"
                            title="Hapus"
                          >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Detail Modal */}
      {showDetailModal && selectedResponse && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex items-center justify-center min-h-screen px-4 pt-4 pb-20 text-center sm:p-0">
            <div className="fixed inset-0 transition-opacity bg-gray-500 bg-opacity-75" onClick={() => setShowDetailModal(false)}></div>

            <div className="relative inline-block w-full max-w-3xl overflow-hidden text-left align-middle transition-all transform bg-white rounded-lg shadow-xl">
              {/* Header */}
              <div className="bg-indigo-600 px-6 py-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold text-white">
                    Detail Response - {getRespondentDisplay(selectedResponse)}
                  </h3>
                  <button
                    onClick={() => setShowDetailModal(false)}
                    className="text-white hover:text-gray-200"
                  >
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              </div>

              {/* Content */}
              <div className="px-6 py-4 max-h-[70vh] overflow-y-auto">
                {/* Response Info */}
                <div className="bg-gray-50 rounded-lg p-4 mb-6">
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <span className="text-gray-600">Respondent:</span>
                      <span className="ml-2 font-medium text-gray-900">
                        {getRespondentDisplay(selectedResponse)}
                      </span>
                    </div>
                    <div>
                      <span className="text-gray-600">Waktu Submit:</span>
                      <span className="ml-2 font-medium text-gray-900">
                        {formatDate(selectedResponse.submitted_at)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Answers */}
                <div className="space-y-6">
                  {selectedResponse.answers && selectedResponse.answers.length > 0 ? (
                    selectedResponse.answers.map((answer, index) => (
                      <div key={answer.id} className="border-b border-gray-200 pb-4 last:border-b-0">
                        <div className="flex items-start">
                          <div className="flex-shrink-0 w-8 h-8 bg-indigo-100 rounded-full flex items-center justify-center">
                            <span className="text-sm font-medium text-indigo-600">{index + 1}</span>
                          </div>
                          <div className="ml-4 flex-1">
                            <h4 className="text-sm font-medium text-gray-900 mb-2">
                              {getQuestionText(answer.question)}
                            </h4>
                            <div className="bg-gray-50 rounded-lg p-3">
                              <p className="text-sm text-gray-700">
                                {getAnswerDisplay(answer)}
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-center text-gray-500">Tidak ada jawaban</p>
                  )}
                </div>
              </div>

              {/* Footer */}
              <div className="bg-gray-50 px-6 py-4 flex justify-end">
                <button
                  onClick={() => setShowDetailModal(false)}
                  className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
};

export default ResponseSurvey;