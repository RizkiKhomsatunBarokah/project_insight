import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { PieChart, Pie, BarChart, Bar, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { responseAPI } from '../services/api';
import DashboardLayout from '../components/DashboardLayout';

const SurveyAnalytics = () => {
  const { surveyId } = useParams();
  const navigate = useNavigate();
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [expandedAnswers, setExpandedAnswers] = useState({});
  const [modalContent, setModalContent] = useState(null);

  const COLORS = ['#4f46e5', '#06b6d4', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#14b8a6'];

  useEffect(() => {
    fetchAnalytics();
  }, [surveyId]);

  const fetchAnalytics = async () => {
    try {
      setLoading(true);
      const response = await responseAPI.analytics(surveyId);
      setAnalytics(response.data);
    } catch (error) {
      console.error('Error fetching analytics:', error);
      alert('Gagal memuat data analytics: ' + (error.response?.data?.detail || error.message));
    } finally {
      setLoading(false);
    }
  };

  const toggleAnswers = (questionId) => {
    setExpandedAnswers(prev => ({
      ...prev,
      [questionId]: !prev[questionId]
    }));
  };

  const openModal = (content) => {
    setModalContent(content);
  };

  const closeModal = () => {
    setModalContent(null);
  };

  const renderTextAnswers = (question) => {
    const isExpanded = expandedAnswers[question.id];
    const displayData = isExpanded ? question.data : question.data.slice(0, 3);

    return (
      <div className="space-y-3">
        {displayData.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            Belum ada jawaban untuk pertanyaan ini
          </div>
        ) : (
          <>
            {displayData.map((answer, idx) => (
              <div key={idx} className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                <div className="flex items-start justify-between mb-2">
                  <span className="font-medium text-gray-900">{answer.respondent}</span>
                  <span className="text-xs text-gray-500">{answer.submitted_at}</span>
                </div>
                <p className="text-gray-700 whitespace-pre-wrap">{answer.answer}</p>
              </div>
            ))}
            
            {question.data.length > 3 && (
              <button
                onClick={() => toggleAnswers(question.id)}
                className="w-full py-2 text-indigo-600 hover:text-indigo-800 font-medium text-sm transition-colors"
              >
                {isExpanded ? 'Tampilkan Lebih Sedikit' : `Tampilkan ${question.data.length - 3} Lainnya`}
              </button>
            )}

            {question.data.length > 5 && (
              <button
                onClick={() => openModal(question)}
                className="w-full py-2 mt-2 bg-indigo-50 text-indigo-600 hover:bg-indigo-100 rounded-lg font-medium text-sm transition-colors"
              >
                Lihat Semua dalam Modal
              </button>
            )}
          </>
        )}
      </div>
    );
  };

  const renderPieChart = (question) => {
    if (!question.data || question.data.length === 0) {
      return (
        <div className="text-center py-8 text-gray-500">
          Belum ada jawaban untuk pertanyaan ini
        </div>
      );
    }

    const chartData = question.data.map(item => ({
      name: item.option,
      value: item.count
    }));

    return (
      <div>
        <ResponsiveContainer width="100%" height={300}>
          <PieChart>
            <Pie
              data={chartData}
              cx="50%"
              cy="50%"
              labelLine={false}
              label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
              outerRadius={80}
              fill="#8884d8"
              dataKey="value"
            >
              {chartData.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
              ))}
            </Pie>
            <Tooltip />
            <Legend />
          </PieChart>
        </ResponsiveContainer>

        <div className="mt-4 grid grid-cols-1 gap-2">
          {question.data.map((item, idx) => (
            <div key={idx} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
              <div className="flex items-center">
                <div
                  className="w-4 h-4 rounded mr-3"
                  style={{ backgroundColor: COLORS[idx % COLORS.length] }}
                />
                <span className="text-gray-700">{item.option}</span>
              </div>
              <div className="text-right">
                <span className="font-semibold text-gray-900">{item.count}</span>
                <span className="text-gray-500 ml-2">({item.percentage}%)</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderBarChart = (question) => {
    if (!question.data || question.data.length === 0) {
      return (
        <div className="text-center py-8 text-gray-500">
          Belum ada jawaban untuk pertanyaan ini
        </div>
      );
    }

    const chartData = question.data.map(item => ({
      name: item.option,
      count: item.count,
      percentage: item.percentage
    }));

    return (
      <div>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" angle={-45} textAnchor="end" height={100} />
            <YAxis />
            <Tooltip />
            <Legend />
            <Bar dataKey="count" fill="#4f46e5" />
          </BarChart>
        </ResponsiveContainer>

        <div className="mt-4 grid grid-cols-1 gap-2">
          {question.data.map((item, idx) => (
            <div key={idx} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
              <span className="text-gray-700">{item.option}</span>
              <div className="text-right">
                <span className="font-semibold text-gray-900">{item.count}</span>
                <span className="text-gray-500 ml-2">({item.percentage}%)</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderRatingChart = (question) => {
    if (!question.data || !question.data.distribution || question.data.distribution.length === 0) {
      return (
        <div className="text-center py-8 text-gray-500">
          Belum ada jawaban untuk pertanyaan ini
        </div>
      );
    }

    const chartData = question.data.distribution.map(item => ({
      name: `Rating ${item.rating}`,
      count: item.count,
      percentage: item.percentage
    }));

    return (
      <div>
        <div className="mb-6 bg-gradient-to-r from-indigo-50 to-purple-50 rounded-lg p-6 text-center">
          <div className="text-sm text-gray-600 mb-2">Rata-rata Rating</div>
          <div className="text-5xl font-bold text-indigo-600">{question.data.average}</div>
          <div className="text-sm text-gray-500 mt-2">dari {question.data.total_responses} responden</div>
        </div>

        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" />
            <YAxis />
            <Tooltip />
            <Legend />
            <Bar dataKey="count" fill="#8b5cf6" />
          </BarChart>
        </ResponsiveContainer>

        <div className="mt-4 grid grid-cols-1 gap-2">
          {question.data.distribution.map((item, idx) => (
            <div key={idx} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
              <div className="flex items-center">
                <span className="text-2xl mr-3">{'⭐'.repeat(item.rating)}</span>
                <span className="text-gray-700">Rating {item.rating}</span>
              </div>
              <div className="text-right">
                <span className="font-semibold text-gray-900">{item.count}</span>
                <span className="text-gray-500 ml-2">({item.percentage}%)</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderQuestion = (question) => {
    return (
      <div key={question.id} className="bg-white rounded-lg shadow-sm p-6 border border-gray-200">
        <div className="mb-4">
          <div className="flex items-start justify-between">
            <h3 className="text-lg font-semibold text-gray-900 flex-1">
              {question.order}. {question.question_text}
            </h3>
            <span className="ml-4 px-3 py-1 bg-indigo-100 text-indigo-800 text-xs font-medium rounded-full whitespace-nowrap">
              {question.question_type.replace('_', ' ').toUpperCase()}
            </span>
          </div>
        </div>

        <div className="mt-6">
          {question.question_type === 'short_text' || question.question_type === 'long_text' ? (
            renderTextAnswers(question)
          ) : question.question_type === 'multiple_choice' ? (
            renderPieChart(question)
          ) : question.question_type === 'checkbox' ? (
            renderBarChart(question)
          ) : question.question_type === 'rating' ? (
            renderRatingChart(question)
          ) : null}
        </div>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Memuat analytics...</p>
        </div>
      </div>
    );
  }

  if (!analytics) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <svg className="mx-auto h-16 w-16 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
          </svg>
          <h3 className="mt-4 text-lg font-medium text-gray-900">Data Analytics Tidak Ditemukan</h3>
          <p className="mt-2 text-gray-600">Survey ini belum memiliki data analytics</p>
          <button
            onClick={() => navigate(-1)}
            className="mt-4 inline-flex items-center px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
          >
            Kembali
          </button>
        </div>
      </div>
    );
  }

  return (
    <DashboardLayout>
        <div className="min-h-screen bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 py-8">
            {/* Header */}
            <div className="mb-8">
            <button
                onClick={() => navigate(-1)}
                className="mb-4 inline-flex items-center text-indigo-600 hover:text-indigo-800 transition-colors"
            >
                <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
                Kembali
            </button>

            <div className="bg-white rounded-lg shadow-sm p-6 border-l-4 border-indigo-500">
                <h1 className="text-3xl font-bold text-gray-900 mb-2">{analytics.survey.title}</h1>
                <div className="flex items-center gap-6 text-gray-600">
                <div className="flex items-center">
                    <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                    </svg>
                    <span className="font-semibold">{analytics.survey.total_responses}</span>
                    <span className="ml-1">Total Responden</span>
                </div>
                <div className="flex items-center">
                    <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <span className="font-semibold">{analytics.questions.length}</span>
                    <span className="ml-1">Pertanyaan</span>
                </div>
                </div>
            </div>
            </div>

            {/* Questions */}
            {analytics.questions.length === 0 ? (
            <div className="bg-white rounded-lg shadow-sm p-12 text-center">
                <svg className="mx-auto h-16 w-16 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <h3 className="mt-4 text-lg font-medium text-gray-900">Belum Ada Pertanyaan</h3>
                <p className="mt-2 text-sm text-gray-500">
                Survey ini belum memiliki pertanyaan
                </p>
            </div>
            ) : (
            <div className="space-y-6">
                {analytics.questions.map(question => renderQuestion(question))}
            </div>
            )}

            {/* Modal */}
            {modalContent && (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                <div className="bg-white rounded-lg max-w-4xl w-full max-h-[80vh] overflow-hidden flex flex-col">
                <div className="p-6 border-b border-gray-200 flex items-center justify-between">
                    <h3 className="text-xl font-semibold text-gray-900">
                    {modalContent.question_text}
                    </h3>
                    <button
                    onClick={closeModal}
                    className="text-gray-400 hover:text-gray-600 transition-colors"
                    >
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                    </button>
                </div>
                <div className="p-6 overflow-y-auto">
                    <div className="space-y-3">
                    {modalContent.data.map((answer, idx) => (
                        <div key={idx} className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                        <div className="flex items-start justify-between mb-2">
                            <span className="font-medium text-gray-900">{answer.respondent}</span>
                            <span className="text-xs text-gray-500">{answer.submitted_at}</span>
                        </div>
                        <p className="text-gray-700 whitespace-pre-wrap">{answer.answer}</p>
                        </div>
                    ))}
                    </div>
                </div>
                </div>
            </div>
            )}
        </div>
        </div>
    </DashboardLayout>
  );
};

export default SurveyAnalytics;