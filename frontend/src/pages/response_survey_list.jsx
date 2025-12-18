import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import DashboardLayout from '../components/DashboardLayout';
import { surveyAPI, teamAPI, responseAPI } from '../services/api';

const ResponseSurveyList = () => {
  const navigate = useNavigate();
  const [surveys, setSurveys] = useState([]);
  const [responses, setResponses] = useState([]);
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
    const teamId = localStorage.getItem('selected_response_team_id');
    const teamRole = localStorage.getItem('selected_response_team_role');
    const teamName = localStorage.getItem('selected_response_team_name');

    //jika user yang login tidak memiliki tim maupun role
    if (!teamId || !teamRole) {
      navigate('/responses');
      return;
    }

    setUserRole(teamRole); //simpan role

    try {
      const teamResponse = await teamAPI.getById(teamId); //ambil tim
      setSelectedTeam(teamResponse.data); //simpan ke state
      await fetchData(teamId);
    } catch (error) {
      console.error('Error fetching team:', error);
      setLoading(false);
    }
  };

  const fetchData = async (teamId) => {
    try {
      //ambil data survey dan response 
      const [surveysResponse, responsesResponse] = await Promise.all([
        surveyAPI.getAll(),
        responseAPI.getAll()
      ]);

      // Filter survey berdasarkan tim
      const teamSurveys = surveysResponse.data.filter(
        survey => survey.team === parseInt(teamId)
      );

      setSurveys(teamSurveys); //simpan survey ke state
      setResponses(responsesResponse.data);
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleChangeTeam = () => {
    //hapus data tim yang tersimpan di local
    localStorage.removeItem('selected_response_team_id');
    localStorage.removeItem('selected_response_team_role');
    localStorage.removeItem('selected_response_team_name');
    navigate('/responses');
  };

  const handleSurveyClick = (surveyId) => {
    navigate(`/responses/survey/${surveyId}`);
  };

  const handleAnalyticsClick = (e, surveyId) => {
    e.stopPropagation();
    navigate(`/responses/analytics/${surveyId}`);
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
      month: 'short',
      year: 'numeric'
    });
  };

  const getResponseCount = (surveyId) => {
    return responses.filter(r => r.survey === surveyId).length;
  };

  const getRoleBadge = () => {
    if (userRole === 'manager') {
      return { bg: 'bg-blue-100', text: 'text-blue-800', label: 'Manager - Full Access' };
    } else if (userRole === 'owner') {
      return { bg: 'bg-purple-100', text: 'text-purple-800', label: 'Owner - View Only' };
    }
    return { bg: 'bg-gray-100', text: 'text-gray-800', label: 'Unknown' };
  };

  //filter
  const filteredSurveys = surveys.filter(survey => {
    const matchStatus = filterStatus === 'all' || survey.status === filterStatus;
    const matchSearch = survey.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                       survey.description?.toLowerCase().includes(searchQuery.toLowerCase());
    return matchStatus && matchSearch;
  });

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
        <h1 className="text-2xl font-bold text-gray-900">Response Survey</h1>
        <p className="text-gray-600">Pilih survey untuk melihat response yang masuk</p>
      </div>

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
            Tidak ada survey yang tersedia untuk tim ini
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filteredSurveys.map((survey) => {
            const responseCount = getResponseCount(survey.id);
            
            return (
              <div
                key={survey.id}
                onClick={() => handleSurveyClick(survey.id)}
                className="bg-white rounded-lg shadow-sm hover:shadow-md transition-all cursor-pointer border-2 border-transparent hover:border-indigo-300"
              >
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

                    {/* Response Count Badge with Analytics Icon */}
                    <div className="ml-4 flex flex-col items-center justify-center bg-indigo-50 rounded-lg p-4 min-w-[120px] relative">
                      {/* Analytics Icon */}
                      <button
                        onClick={(e) => handleAnalyticsClick(e, survey.id)}
                        className="absolute top-2 right-2 p-1.5 bg-white rounded-full shadow-sm hover:bg-indigo-100 hover:shadow-md transition-all group"
                        title="Lihat Analytics"
                      >
                        <svg 
                          className="w-4 h-4 text-indigo-600 group-hover:text-indigo-800" 
                          fill="none" 
                          stroke="currentColor" 
                          viewBox="0 0 24 24"
                        >
                          <path 
                            strokeLinecap="round" 
                            strokeLinejoin="round" 
                            strokeWidth={2} 
                            d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" 
                          />
                        </svg>
                      </button>
                      
                      <div className="text-3xl font-bold text-indigo-600 mt-2">{responseCount}</div>
                      <div className="text-xs text-gray-600 mt-1">Response</div>
                    </div>
                  </div>

                  {/* View Button */}
                  <div className="mt-4 pt-4 border-t border-gray-100">
                    <button className="w-full inline-flex items-center justify-center px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors text-sm font-medium">
                      <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                      Lihat Response
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </DashboardLayout>
  );
};

export default ResponseSurveyList;