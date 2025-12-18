import { useState, useEffect } from 'react';
import { LineChart, Line, BarChart, Bar, PieChart, Pie, Cell, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import DashboardLayout from '../components/DashboardLayout';

const DashboardHome = () => {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    totalSurveys: 0,
    totalRespondents: 0,
    totalResponses: 0,
    totalTeams: 0,
  });
  const [userTeams, setUserTeams] = useState([]);
  const [surveyStatusData, setSurveyStatusData] = useState([]);
  const [responsesTrendData, setResponsesTrendData] = useState([]);
  const [teamStatsData, setTeamStatsData] = useState([]);
  const [timeRange, setTimeRange] = useState('7days');

  useEffect(() => {
    fetchDashboardData();
    
    const interval = setInterval(() => {
      fetchDashboardData();
    }, 30000);
    
    return () => clearInterval(interval);
  }, []);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      
      const { authAPI, teamAPI, teamMemberAPI, surveyAPI, respondentAPI, responseAPI } = await import('../services/api');
      
      const profileResponse = await authAPI.getProfile();
      const username = profileResponse.data.username;

      const [teamsResponse, membersResponse, surveysResponse, respondentsResponse, responsesResponse] = await Promise.all([
        teamAPI.getAll(),
        teamMemberAPI.getAll(),
        surveyAPI.getAll(),
        respondentAPI.getAll(),
        responseAPI.getAll()
      ]);

      const allTeams = teamsResponse.data;
      const allMembers = membersResponse.data;
      const allSurveys = surveysResponse.data;
      const allRespondents = respondentsResponse.data;
      const allResponses = responsesResponse.data;

      const userAccessibleTeams = allTeams.filter(team => {
        const isOwner = team.owner === username;
        const isMember = allMembers.some(
          member => member.team === team.name_team && member.user === username
        );
        return isOwner || isMember;
      });

      const teamsWithRole = userAccessibleTeams.map(team => {
        const isOwner = team.owner === username;
        const memberData = allMembers.find(
          member => member.team === team.name_team && member.user === username
        );
        return {
          ...team,
          userRole: memberData ? memberData.role : (isOwner ? 'owner' : null)
        };
      });

      setUserTeams(teamsWithRole);

      const teamsForStats = teamsWithRole.filter(team => team.userRole !== 'integrator');
      const teamIds = teamsForStats.map(t => t.id);
      const userSurveys = allSurveys.filter(s => teamIds.includes(s.team));
      const userRespondents = allRespondents.filter(r => teamIds.includes(r.team));
      const userResponses = allResponses.filter(res => {
        const survey = allSurveys.find(s => s.id === res.survey);
        return survey && teamIds.includes(survey.team);
      });

      setStats({
        totalSurveys: userSurveys.length,
        totalRespondents: userRespondents.length,
        totalResponses: userResponses.length,
        totalTeams: teamsWithRole.length,
      });

      const statusCounts = {
        draft: userSurveys.filter(s => s.status === 'draft').length,
        active: userSurveys.filter(s => s.status === 'active').length,
        closed: userSurveys.filter(s => s.status === 'closed').length,
      };
      setSurveyStatusData([
        { name: 'Draft', value: statusCounts.draft, color: '#6B7280' },
        { name: 'Aktif', value: statusCounts.active, color: '#10B981' },
        { name: 'Ditutup', value: statusCounts.closed, color: '#EF4444' }
      ]);

      const last7Days = Array.from({ length: 7 }, (_, i) => {
        const date = new Date();
        date.setDate(date.getDate() - (6 - i));
        return date;
      });

      const trendData = last7Days.map(date => {
        const dateStr = date.toISOString().split('T')[0];
        const count = userResponses.filter(r => {
          const responseDate = new Date(r.submitted_at).toISOString().split('T')[0];
          return responseDate === dateStr;
        }).length;
        
        return {
          date: date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }),
          responses: count
        };
      });
      setResponsesTrendData(trendData);

      const teamStats = teamsForStats.map(team => {
        const teamSurveys = userSurveys.filter(s => s.team === team.id);
        const teamRespondents = userRespondents.filter(r => r.team === team.id);
        const teamResponses = userResponses.filter(res => {
          const survey = allSurveys.find(s => s.id === res.survey);
          return survey && survey.team === team.id;
        });

        return {
          name: team.name_team.length > 15 ? team.name_team.substring(0, 15) + '...' : team.name_team,
          surveys: teamSurveys.length,
          respondents: teamRespondents.length,
          responses: teamResponses.length
        };
      });
      setTeamStatsData(teamStats);

    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    <DashboardLayout>
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50 flex items-center justify-center">
        <div className="text-center">
          <div className="relative">
            <div className="animate-spin rounded-full h-20 w-20 border-4 border-indigo-200 border-t-indigo-600 mx-auto"></div>
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-12 h-12 bg-indigo-100 rounded-full"></div>
            </div>
          </div>
          <p className="mt-6 text-gray-700 text-lg font-medium">Memuat Dashboard...</p>
        </div>
      </div>
    );
    </DashboardLayout>
  }

  return (
    <DashboardLayout>
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50">
      <div className="max-w-[1600px] mx-auto p-6 space-y-6">
        
        {/* Header Section */}
        <div className="bg-white rounded-2xl shadow-lg p-8">
          <div className="flex justify-between items-start mb-8">
            <div>
              <h1 className="text-4xl font-bold mb-2 text-gray-900">Dashboard Analytics</h1>
              <p className="text-gray-600 text-lg">
                {new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} • 
                {new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })} WIB
              </p>
            </div>
            <div className="flex gap-3">
              <button 
                onClick={fetchDashboardData}
                className="bg-indigo-600 text-white rounded-lg px-4 py-2 hover:bg-indigo-700 transition-all flex items-center gap-2"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                Refresh
              </button>
            </div>
          </div>

          {/* Quick Stats */}
          <div className="grid grid-cols-4 gap-4">
            {[
              { label: 'Total Survey',  value: stats.totalSurveys,     icon: '📊', color: 'bg-indigo-600' },
              { label: 'Responden',     value: stats.totalRespondents, icon: '👥', color: 'bg-indigo-500' },
              { label: 'Response',      value: stats.totalResponses,   icon: '✅', color: 'bg-indigo-400' },
              { label: 'Tim Aktif',     value: stats.totalTeams,       icon: '🏢', color: 'bg-indigo-300' },
            ].map((stat, idx) => (
              <div key={idx} className={`${stat.color} rounded-xl p-6 text-white shadow-md hover:shadow-lg transition-all`}>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-3xl">{stat.icon}</span>
                </div>
                <div className="text-4xl font-bold mb-2">{stat.value}</div>
                <div className="text-white/90 text-sm font-medium">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Main Charts Grid */}
        <div className="grid grid-cols-3 gap-6">
          
          {/* Response Trend */}
          <div className="col-span-2 bg-white rounded-2xl shadow-lg p-6">
            <h2 className="text-xl font-bold text-gray-900 mb-6">Tren Response (7 Hari Terakhir)</h2>
            <ResponsiveContainer width="100%" height={320}>
              <AreaChart data={responsesTrendData}>
                <defs>
                  <linearGradient id="colorResponses" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366F1" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#6366F1" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="date" stroke="#9CA3AF" />
                <YAxis stroke="#9CA3AF" />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#fff', border: '1px solid #e5e7eb', borderRadius: '8px' }}
                />
                <Area type="monotone" dataKey="responses" stroke="#6366F1" strokeWidth={3} fillOpacity={1} fill="url(#colorResponses)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          {/* Survey Status Distribution */}
          <div className="bg-white rounded-2xl shadow-lg p-6">
            <h2 className="text-xl font-bold text-gray-900 mb-4">Distribusi Status Survey</h2>
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie
                  data={surveyStatusData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={90}
                  paddingAngle={5}
                  dataKey="value"
                  label={({ name, value }) => value > 0 ? `${name}: ${value}` : ''}
                >
                  {surveyStatusData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
            <div className="mt-4 space-y-2">
              {surveyStatusData.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full" style={{ backgroundColor: item.color }}></div>
                    <span className="text-sm text-gray-600">{item.name}</span>
                  </div>
                  <span className="font-semibold text-gray-900">{item.value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Team Statistics */}
        <div className="bg-white rounded-2xl shadow-lg p-6">
          <h2 className="text-xl font-bold text-gray-900 mb-6">Statistik Per Tim</h2>
          {teamStatsData.length > 0 ? (
            <ResponsiveContainer width="100%" height={320}>
              <BarChart data={teamStatsData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="name" stroke="#9CA3AF" />
                <YAxis stroke="#9CA3AF" />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#fff', border: '1px solid #e5e7eb', borderRadius: '8px' }}
                />
                <Legend />
                <Bar dataKey="surveys" fill="#3B82F6" radius={[8, 8, 0, 0]} name="Survey" />
                <Bar dataKey="respondents" fill="#10B981" radius={[8, 8, 0, 0]} name="Responden" />
                <Bar dataKey="responses" fill="#8B5CF6" radius={[8, 8, 0, 0]} name="Response" />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="text-center py-12 text-gray-500">
              <p>Tidak ada data tim</p>
            </div>
          )}
        </div>

        {/* My Teams */}
        <div className="bg-white rounded-2xl shadow-lg p-6">
          <h2 className="text-xl font-bold text-gray-900 mb-6">Tim Saya</h2>
          {userTeams.length === 0 ? (
            <div className="text-center py-12">
              <div className="text-6xl mb-4">👥</div>
              <p className="text-gray-500 mb-4">Anda belum tergabung dalam tim manapun</p>
              <button className="px-6 py-3 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 font-medium">
                Buat Tim Baru
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {userTeams.map((team) => (
                <div
                  key={team.id}
                  className="border-2 border-gray-200 rounded-xl p-5 hover:border-indigo-400 hover:shadow-lg transition-all cursor-pointer bg-gradient-to-br from-white to-gray-50"
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <div className="w-10 h-10 rounded-lg bg-indigo-100 flex items-center justify-center text-xl">
                        🏢
                      </div>
                      <h3 className="font-bold text-gray-900">{team.name_team}</h3>
                    </div>
                    <span className={`text-xs px-3 py-1 rounded-full font-semibold ${
                      team.userRole === 'owner' ? 'bg-purple-100 text-purple-800' :
                      team.userRole === 'manager' ? 'bg-blue-100 text-blue-800' :
                      team.userRole === 'integrator' ? 'bg-yellow-100 text-yellow-800' :
                      'bg-gray-100 text-gray-800'
                    }`}>
                      {team.userRole}
                    </span>
                  </div>
                  <p className="text-sm text-gray-600">
                    <span className="font-medium">Owner:</span> {team.owner}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Auto-refresh indicator */}
        <div className="text-center py-4">
          <p className="text-sm text-gray-500 flex items-center justify-center gap-2">
            <svg className="w-4 h-4 animate-spin" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            Dashboard di-refresh otomatis setiap 30 detik
          </p>
        </div>

      </div>
    </div>
    </DashboardLayout>
  );
};

export default DashboardHome;