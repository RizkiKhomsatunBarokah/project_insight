import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import DashboardLayout from '../components/DashboardLayout';
import { surveyAPI, questionAPI } from '../services/api';
import ConditionalLogicModal from '../components/ConditionalLogicModal';
import Swal from 'sweetalert2';

const SurveyDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [survey, setSurvey] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showConditionalModal, setShowConditionalModal] = useState(false);
  const [selectedQuestion, setSelectedQuestion] = useState(null);
  
  const selectedTeamRole = localStorage.getItem('selected_team_role');
  const selectedTeamId = localStorage.getItem('selected_team_id');

  useEffect(() => {
    fetchSurveyDetail();
  }, [id]);

  const fetchSurveyDetail = async () => {
    try {
      setLoading(true);
      const response = await surveyAPI.getById(id);
      
      if (response.data.team !== parseInt(selectedTeamId)) {
        navigate('/surveys/list');
        return;
      }
      
      setSurvey(response.data);
    } catch (err) {
      setError('Gagal mengambil data survey');
      console.error('Error fetching survey:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteQuestion = async (questionId) => {
    const confirmDelete = await Swal.fire({
      title: 'Hapus Pertanyaan?',
      text: `Apakah Anda yakin ingin menghapus pertanyaan ini?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Ya, hapus',
      cancelButtonText: 'Batal',
      customClass: {
        confirmButton: 'swal-error-btn',
        cancelButton: 'swal-cancel-btn',
      },
    });

    if (!confirmDelete.isConfirmed) return;

    try {
      await questionAPI.delete(questionId);
      await Swal.fire({
        title: 'Berhasil!',
        text: 'Pertanyaan berhasil dihapus.',
        icon: 'success',
        confirmButtonText: 'OK',
        customClass: {
          confirmButton: 'swal-success-btn',
        },
      });
      fetchSurveyDetail();
    } catch (err) {
      console.error('Error deleting question:', err);
      Swal.fire({
        title: 'Gagal!',
        text: 'Gagal menghapus pertanyaan. Silakan coba lagi.',
        icon: 'error',
        confirmButtonText: 'OK',
        customClass: {
          confirmButton: 'swal-error-btn',
        },
      });
    }
  };

  const handleOpenConditionalLogic = (question) => {
    setSelectedQuestion(question);
    setShowConditionalModal(true);
  };

  const getStatusBadge = (status) => {
    const statusConfig = {
      draft: { bg: 'bg-gray-100', text: 'text-gray-800', label: 'Draft' },
      active: { bg: 'bg-green-100', text: 'text-green-800', label: 'Aktif' },
      closed: { bg: 'bg-red-100', text: 'text-red-800', label: 'Ditutup' },
    };
    const config = statusConfig[status] || statusConfig.draft;
    return (
      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${config.bg} ${config.text}`}>
        {config.label}
      </span>
    );
  };

  const getDistributionBadge = (type) => {
    const isPublic = type === 'public';
    return (
      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
        isPublic ? 'bg-blue-100 text-blue-800' : 'bg-purple-100 text-purple-800'
      }`}>
        {isPublic ? 'Public' : 'Private'}
      </span>
    );
  };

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

  const getQuestionTypeLabel = (type) => {
    const types = {
      short_text: 'Text Pendek',
      long_text: 'Text Panjang',
      multiple_choice: 'Pilihan Ganda',
      checkbox: 'Checkbox',
      rating: 'Rating',
    };
    return types[type] || type;
  };

  const isManager = selectedTeamRole === 'manager';
  const canEdit = isManager;
  const canAddQuestion = isManager;
  const canEditQuestion = isManager;
  const canDeleteQuestion = isManager;

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">Memuat data survey...</p>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  if (error || !survey) {
    return (
      <DashboardLayout>
        <div className="text-center py-12">
          <svg className="mx-auto h-16 w-16 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <h3 className="mt-4 text-lg font-medium text-gray-900">Survey tidak ditemukan</h3>
          <button
            onClick={() => navigate('/surveys/list')}
            className="mt-6 inline-flex items-center px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
          >
            Kembali ke Daftar Survey
          </button>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <Link
          to="/surveys/list"
          className="inline-flex items-center text-gray-600 hover:text-gray-900 mb-3"
        >
          <svg className="w-5 h-5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          Kembali ke Daftar Survey
        </Link>

        <div className="bg-white rounded-lg shadow-sm p-6">
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-2">
                <h1 className="text-2xl font-bold text-gray-900">{survey.title}</h1>
                {getStatusBadge(survey.status)}
                {getDistributionBadge(survey.distribution_type)}
              </div>
              
              {survey.description && (
                <p className="text-gray-600 mb-4">{survey.description}</p>
              )}

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                <div>
                  <span className="text-gray-500">Tanggal Mulai:</span>
                  <p className="font-medium text-gray-900">{formatDate(survey.start_date)}</p>
                </div>
                <div>
                  <span className="text-gray-500">Tanggal Selesai:</span>
                  <p className="font-medium text-gray-900">{formatDate(survey.end_date)}</p>
                </div>
                <div>
                  <span className="text-gray-500">Total Pertanyaan:</span>
                  <p className="font-medium text-gray-900">{survey.questions?.length || 0} Pertanyaan</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Action buttons bar */}
        <div className="flex items-center justify-end gap-3 px-6 mt-2">
          {canEdit && (
            <button
              onClick={() => navigate(`/surveys/${id}/edit`)}
              className="inline-flex items-center px-3 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition text-sm font-medium"
            >
              <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
              Edit Survey
            </button>
          )}

          {(selectedTeamRole === 'manager' || selectedTeamRole === 'owner') && (
            <button
              onClick={() => navigate(`/surveys/${id}/theme`)}
              className={`inline-flex items-center px-3 py-2 rounded-md transition text-sm font-medium ${
                selectedTeamRole === 'manager'
                  ? 'bg-purple-600 text-white hover:bg-purple-700'
                  : 'bg-purple-100 text-purple-700 hover:bg-purple-200'
              }`}
            >
              <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01" />
              </svg>
              Custom Branding
            </button>
          )}
        </div>

        {/* Questions Section */}
        <div className="bg-white rounded-lg shadow-sm">
          <div className="px-6 py-4 border-b border-gray-200">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-gray-900">Daftar Pertanyaan</h2>
                <p className="text-sm text-gray-600">
                  {isManager ? 'Kelola pertanyaan survey Anda' : 'Lihat daftar pertanyaan'}
                </p>
              </div>
              {canAddQuestion && (
                <button
                  onClick={() => navigate(`/surveys/${id}/add-question`)}
                  className="inline-flex items-center px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
                >
                  <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                  Tambah Pertanyaan
                </button>
              )}
            </div>
          </div>

          {/* Questions List */}
          <div className="divide-y divide-gray-200">
            {!survey.questions || survey.questions.length === 0 ? (
              <div className="p-12 text-center">
                <svg className="mx-auto h-16 w-16 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <h3 className="mt-4 text-lg font-medium text-gray-900">Belum ada pertanyaan</h3>
                <p className="mt-2 text-sm text-gray-500">
                  {canAddQuestion 
                    ? 'Mulai dengan menambahkan pertanyaan pertama untuk survey ini'
                    : 'Survey ini belum memiliki pertanyaan'}
                </p>
                {canAddQuestion && (
                  <button
                    onClick={() => navigate(`/surveys/${id}/add-question`)}
                    className="mt-6 inline-flex items-center px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
                  >
                    <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                    </svg>
                    Tambah Pertanyaan
                  </button>
                )}
              </div>
            ) : (
              survey.questions.map((question, index) => (
                <div key={question.id} className="p-6 hover:bg-gray-50 transition-colors">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-indigo-100 text-indigo-600 font-semibold text-sm">
                          {index + 1}
                        </span>
                        <h3 className="text-base font-medium text-gray-900">{question.question_text}</h3>
                        <span className="inline-flex items-center px-2 py-1 rounded text-xs font-medium bg-gray-100 text-gray-700">
                          {getQuestionTypeLabel(question.question_type)}
                        </span>
                        
                        {/* ✨ Conditional Logic Badge */}
                        {question.has_condition && (
                          <span className="inline-flex items-center px-2 py-1 rounded text-xs font-medium bg-amber-100 text-amber-700">
                            <svg className="w-3 h-3 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                            </svg>
                            Conditional
                          </span>
                        )}
                      </div>

                      {/* ✨ Show Condition Info */}
                      {question.has_condition && question.condition_question_text && (
                        <div className="ml-11 mt-2 p-2 bg-amber-50 border border-amber-200 rounded text-xs">
                          <span className="text-amber-800">
                            <strong>Kondisi:</strong> Tampil jika "{question.condition_question_text}" {question.condition_operator === 'equals' ? 'sama dengan' : question.condition_operator === 'not_equals' ? 'tidak sama dengan' : 'mengandung'} "{Array.isArray(question.condition_value) ? question.condition_value.join(', ') : question.condition_value}"
                          </span>
                        </div>
                      )}

                      {/* Options */}
                      {question.options && question.options.length > 0 && (
                        <div className="ml-11 mt-3">
                          <p className="text-xs text-gray-500 mb-2">Pilihan Jawaban:</p>
                          <ul className="space-y-1">
                            {question.options.map((option) => (
                              <li key={option.id} className="flex items-center text-sm text-gray-700">
                                <svg className="w-4 h-4 mr-2 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                                {option.option_text}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>

                    {/* Action Buttons - Only for Manager */}
                    <div className="flex items-center gap-2 ml-4">
                      {/* ✨ Conditional Logic Button */}
                      {canEditQuestion && (
                        <button
                          onClick={() => handleOpenConditionalLogic(question)}
                          className={`p-2 rounded-lg transition-colors ${
                            question.has_condition 
                              ? 'text-amber-600 hover:bg-amber-50' 
                              : 'text-gray-400 hover:bg-gray-100'
                          }`}
                          title="Conditional Logic"
                        >
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                          </svg>
                        </button>
                      )}
                      
                      {canEditQuestion && (
                        <button
                          onClick={() => navigate(`/surveys/${id}/questions/${question.id}/edit`)}
                          className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                          title="Edit Pertanyaan"
                        >
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                          </svg>
                        </button>
                      )}
                      {canDeleteQuestion && (
                        <button
                          onClick={() => handleDeleteQuestion(question.id)}
                          className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          title="Hapus Pertanyaan"
                        >
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* ✨ Conditional Logic Modal */}
        <ConditionalLogicModal
          show={showConditionalModal}
          onClose={() => {
            setShowConditionalModal(false);
            setSelectedQuestion(null);
          }}
          question={selectedQuestion}
          surveyId={id}
          onSuccess={fetchSurveyDetail}
        />
      </div>
    </DashboardLayout>
  );
};

export default SurveyDetailPage;