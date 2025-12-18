import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import DashboardLayout from '../components/DashboardLayout';
import { teamAPI, teamMemberAPI, authAPI } from '../services/api';

const WebhookTeamSelection = () => {
  const navigate = useNavigate();
  const [teams, setTeams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState(null);
  const [hoveredCard, setHoveredCard] = useState(null);

  useEffect(() => {
    fetchUserTeams();
  }, []);

  const fetchUserTeams = async () => {
    try {
      setLoading(true);
      
      const profileResponse = await authAPI.getProfile();
      setCurrentUser(profileResponse.data);
      
      const [teamsResponse, membersResponse] = await Promise.all([
        teamAPI.getAll(),
        teamMemberAPI.getAll()
      ]);

      const allTeams = teamsResponse.data;
      const allMembers = membersResponse.data;
      const username = profileResponse.data.username;

      const userTeams = allTeams.filter(team => {
        const isOwner = team.owner === username;
        const isMember = allMembers.some(
          member => member.team === team.name_team && member.user === username
        );
        return isOwner || isMember;
      });

      const teamsWithRole = userTeams.map(team => {
        const isOwner = team.owner === username;
        const memberData = allMembers.find(
          member => member.team === team.name_team && member.user === username
        );
        
        const userRole = memberData ? memberData.role : (isOwner ? 'owner' : null);
        
        return {
          ...team,
          userRole: userRole
        };
      });

      setTeams(teamsWithRole);
      
    } catch (error) {
      console.error('Error fetching teams:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleTeamSelect = (team) => {
    localStorage.setItem('selected_webhook_team_id', team.id);
    localStorage.setItem('selected_webhook_team_role', team.userRole);
    localStorage.setItem('selected_webhook_team_name', team.name_team);
    navigate('/webhooks/list');
  };

  const getRoleColor = (role) => {
    const colors = {
      manager: '#3B5BFF',
      owner: '#A887FF',
      integrator: '#FFB170'
    };
    return colors[role] || '#6B7280';
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-screen">
          <div className="text-center">
            <div className="relative w-20 h-20 mx-auto mb-5">
              <div className="absolute inset-0 rounded-full border-4" style={{ borderColor: 'rgba(59, 91, 255, 0.1)' }}></div>
              <div className="absolute inset-0 rounded-full border-4 border-t-transparent animate-spin" style={{ borderColor: '#3B5BFF', borderTopColor: 'transparent' }}></div>
              <div className="absolute inset-3 rounded-full" style={{ backgroundColor: 'rgba(59, 91, 255, 0.05)' }}></div>
            </div>
            <p className="text-gray-700 font-medium">Memuat data tim...</p>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="max-w-5xl mx-auto px-6 py-8">
        {/* Header dengan style unik */}
        <div className="mb-10">
          <div className="inline-flex items-center gap-3 mb-3">
            <div 
              className="h-1 w-12 rounded-full"
              style={{ background: 'linear-gradient(to right, #3B5BFF, #A887FF, #FFB170)' }}
            ></div>
            <h1 className="text-3xl font-bold text-gray-900">Webhook Teams</h1>
          </div>
          <p className="text-gray-600 text-lg ml-15">Pilih tim untuk mengelola webhook integrasi</p>
        </div>

        {teams.length === 0 ? (
          <div className="relative overflow-hidden bg-gradient-to-br from-gray-50 to-blue-50 rounded-3xl p-16 text-center border border-gray-200">
            <div className="absolute top-0 right-0 w-64 h-64 bg-blue-100 rounded-full blur-3xl opacity-30 -mr-32 -mt-32"></div>
            <div className="absolute bottom-0 left-0 w-64 h-64 bg-purple-100 rounded-full blur-3xl opacity-30 -ml-32 -mb-32"></div>
            
            <div className="relative">
              <div className="w-28 h-28 bg-white rounded-2xl shadow-lg flex items-center justify-center mx-auto mb-6 transform rotate-3">
                <svg className="w-14 h-14 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} 
                    d="M13 10V3L4 14h7v7l9-11h-7z" 
                  />
                </svg>
              </div>
              <h3 className="text-2xl font-bold text-gray-900 mb-3">
                Belum Ada Tim
              </h3>
              <p className="text-gray-600 max-w-md mx-auto mb-8 leading-relaxed">
                Anda belum terdaftar di tim manapun untuk mengelola webhook
              </p>
              <button
                onClick={() => navigate('/teams')}
                className="inline-flex items-center gap-2 px-7 py-3.5 bg-gray-900 text-white rounded-xl hover:bg-gray-800 font-medium transition-all shadow-lg hover:shadow-xl transform hover:scale-105"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                </svg>
                Lihat Semua Tim
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {teams.map((team) => {
              const roleColor = getRoleColor(team.userRole);
              const isHovered = hoveredCard === team.id;
              const hasFullAccess = team.userRole === 'manager' || team.userRole === 'integrator';
              
              return (
                <div
                  key={team.id}
                  onMouseEnter={() => setHoveredCard(team.id)}
                  onMouseLeave={() => setHoveredCard(null)}
                  onClick={() => handleTeamSelect(team)}
                  className="group relative bg-white rounded-2xl border-2 border-gray-100 hover:border-transparent transition-all duration-300 cursor-pointer overflow-hidden"
                  style={{
                    boxShadow: isHovered ? '0 20px 40px -12px rgba(0, 0, 0, 0.15)' : '0 4px 6px -1px rgba(0, 0, 0, 0.05)',
                    transform: isHovered ? 'translateY(-4px)' : 'translateY(0)'
                  }}
                >
                  {/* Gradient background on hover */}
                  <div 
                    className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300"
                    style={{
                      background: `linear-gradient(to bottom right, ${roleColor}10, white, ${roleColor}05)`
                    }}
                  ></div>

                  {/* Accent line */}
                  <div 
                    className="absolute left-0 top-0 bottom-0 w-1.5"
                    style={{
                      background: `linear-gradient(to bottom, ${roleColor}, ${roleColor}CC)`
                    }}
                  ></div>

                  <div className="relative p-7">
                    {/* Header */}
                    <div className="flex items-start justify-between mb-6">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <div 
                            className="w-10 h-10 rounded-xl flex items-center justify-center"
                            style={{ backgroundColor: `${roleColor}15` }}
                          >
                            <svg 
                              className="w-5 h-5"
                              style={{ color: roleColor }}
                              fill="none" stroke="currentColor" viewBox="0 0 24 24"
                            >
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                            </svg>
                          </div>
                          <div>
                            <h2 className="text-xl font-bold text-gray-900">
                              {team.name_team}
                            </h2>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 ml-13">
                          <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                          </svg>
                          <span className="text-sm text-gray-600">{team.owner}</span>
                        </div>
                      </div>
                      
                      {/* Badge dengan style yang lebih unik */}
                      <div 
                        className="px-4 py-2 rounded-lg font-semibold text-sm flex items-center gap-2 text-white"
                        style={{ backgroundColor: roleColor }}
                      >
                        {team.userRole === 'manager' ? (
                          <>
                            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                              <path fillRule="evenodd" d="M18 8a6 6 0 01-7.743 5.743L10 14l-1 1-1 1H6v2H2v-4l4.257-4.257A6 6 0 1118 8zm-6-4a1 1 0 100 2 2 2 0 012 2 1 1 0 102 0 4 4 0 00-4-4z" clipRule="evenodd" />
                            </svg>
                            Manager
                          </>
                        ) : team.userRole === 'owner' ? (
                          <>
                            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                              <path d="M10 12a2 2 0 100-4 2 2 0 000 4z" />
                              <path fillRule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd" />
                            </svg>
                            Owner
                          </>
                        ) : (
                          <>
                            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                              <path fillRule="evenodd" d="M11.49 3.17c-.38-1.56-2.6-1.56-2.98 0a1.532 1.532 0 01-2.286.948c-1.372-.836-2.942.734-2.106 2.106.54.886.061 2.042-.947 2.287-1.561.379-1.561 2.6 0 2.978a1.532 1.532 0 01.947 2.287c-.836 1.372.734 2.942 2.106 2.106a1.532 1.532 0 012.287.947c.379 1.561 2.6 1.561 2.978 0a1.533 1.533 0 012.287-.947c1.372.836 2.942-.734 2.106-2.106a1.533 1.533 0 01.947-2.287c1.561-.379 1.561-2.6 0-2.978a1.532 1.532 0 01-.947-2.287c.836-1.372-.734-2.942-2.106-2.106a1.532 1.532 0 01-2.287-.947zM10 13a3 3 0 100-6 3 3 0 000 6z" clipRule="evenodd" />
                            </svg>
                            Integrator
                          </>
                        )}
                      </div>
                    </div>

                    {/* Content dalam 2 kolom */}
                    <div className="grid grid-cols-5 gap-6">
                      {/* Kolom kiri - Stats atau info tambahan */}
                      <div className="col-span-2 space-y-3">
                        <div 
                          className="p-4 rounded-xl border-2"
                          style={{
                            borderColor: `${roleColor}30`,
                            backgroundColor: `${roleColor}08`
                          }}
                        >
                          <div className="text-2xl font-bold text-gray-900 mb-1">
                            {hasFullAccess ? '∞' : '👁'}
                          </div>
                          <div 
                            className="text-xs font-semibold uppercase tracking-wide"
                            style={{ color: roleColor }}
                          >
                            {hasFullAccess ? 'Unlimited Access' : 'Read Only'}
                          </div>
                        </div>
                      </div>

                      {/* Kolom kanan - Permission details */}
                      <div className="col-span-3">
                        <h4 className="font-bold text-gray-900 mb-3 text-sm uppercase tracking-wide">
                          {hasFullAccess ? 'Akses Penuh' : 'Akses Terbatas'}
                        </h4>
                        
                        {team.userRole === 'manager' ? (
                          <div className="space-y-2">
                            <div className="flex items-start gap-2">
                              <div className="w-5 h-5 rounded-full bg-green-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                                <svg className="w-3 h-3 text-green-600" fill="currentColor" viewBox="0 0 20 20">
                                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                </svg>
                              </div>
                              <p className="text-sm text-gray-700 leading-snug">Buat & konfigurasi webhook</p>
                            </div>
                            <div className="flex items-start gap-2">
                              <div className="w-5 h-5 rounded-full bg-green-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                                <svg className="w-3 h-3 text-green-600" fill="currentColor" viewBox="0 0 20 20">
                                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                </svg>
                              </div>
                              <p className="text-sm text-gray-700 leading-snug">Edit & hapus webhook</p>
                            </div>
                            <div className="flex items-start gap-2">
                              <div className="w-5 h-5 rounded-full bg-green-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                                <svg className="w-3 h-3 text-green-600" fill="currentColor" viewBox="0 0 20 20">
                                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                </svg>
                              </div>
                              <p className="text-sm text-gray-700 leading-snug">Kelola semua integrasi tim</p>
                            </div>
                          </div>
                        ) : team.userRole === 'integrator' ? (
                          <div className="space-y-2">
                            <div className="flex items-start gap-2">
                              <div className="w-5 h-5 rounded-full bg-green-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                                <svg className="w-3 h-3 text-green-600" fill="currentColor" viewBox="0 0 20 20">
                                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                </svg>
                              </div>
                              <p className="text-sm text-gray-700 leading-snug">Buat & kelola webhook API</p>
                            </div>
                            <div className="flex items-start gap-2">
                              <div className="w-5 h-5 rounded-full bg-green-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                                <svg className="w-3 h-3 text-green-600" fill="currentColor" viewBox="0 0 20 20">
                                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                </svg>
                              </div>
                              <p className="text-sm text-gray-700 leading-snug">Edit & test webhook endpoint</p>
                            </div>
                            <div className="flex items-start gap-2">
                              <div className="w-5 h-5 rounded-full bg-green-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                                <svg className="w-3 h-3 text-green-600" fill="currentColor" viewBox="0 0 20 20">
                                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                </svg>
                              </div>
                              <p className="text-sm text-gray-700 leading-snug">Monitor webhook logs</p>
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-2">
                            <div className="flex items-start gap-2">
                              <div className="w-5 h-5 rounded-full bg-green-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                                <svg className="w-3 h-3 text-green-600" fill="currentColor" viewBox="0 0 20 20">
                                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                </svg>
                              </div>
                              <p className="text-sm text-gray-700 leading-snug">Lihat daftar webhook</p>
                            </div>
                            <div className="flex items-start gap-2">
                              <div className="w-5 h-5 rounded-full bg-green-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                                <svg className="w-3 h-3 text-green-600" fill="currentColor" viewBox="0 0 20 20">
                                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                </svg>
                              </div>
                              <p className="text-sm text-gray-700 leading-snug">Monitor status webhook</p>
                            </div>
                            <div className="flex items-start gap-2">
                              <div className="w-5 h-5 rounded-full bg-red-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                                <svg className="w-3 h-3 text-red-600" fill="currentColor" viewBox="0 0 20 20">
                                  <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                                </svg>
                              </div>
                              <p className="text-sm text-gray-500 leading-snug">Tidak bisa buat/edit webhook</p>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* CTA Button */}
                    <button
                      onClick={() => handleTeamSelect(team)}
                      className="mt-6 w-full py-3.5 rounded-xl font-semibold text-white transition-all flex items-center justify-center gap-2"
                      style={{
                        background: `linear-gradient(to right, ${roleColor}, ${roleColor}CC)`,
                        boxShadow: `0 10px 25px -5px ${roleColor}40`
                      }}
                      onMouseOver={(e) => {
                        e.currentTarget.style.background = `linear-gradient(to right, ${roleColor}CC, ${roleColor}99)`;
                      }}
                      onMouseOut={(e) => {
                        e.currentTarget.style.background = `linear-gradient(to right, ${roleColor}, ${roleColor}CC)`;
                      }}
                    >
                      <span>{hasFullAccess ? 'Kelola Webhook' : 'Lihat Webhook'}</span>
                      <svg className="w-5 h-5 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                      </svg>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default WebhookTeamSelection;