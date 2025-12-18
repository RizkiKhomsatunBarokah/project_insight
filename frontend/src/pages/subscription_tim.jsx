import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import DashboardLayout from '../components/DashboardLayout';
import { teamAPI, subscriptionAPI, authAPI } from '../services/api';
import Swal from 'sweetalert2';

const SubscriptionPage = () => {
  const [teams, setTeams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);

  // Subscription features untuk display
  const SUBSCRIPTION_FEATURES = {
    starter: {
      name: 'Starter',
      color: 'bg-gray-100 text-gray-800',
      price: 'Gratis'
    },
    pro: {
      name: 'Pro',
      color: 'bg-blue-100 text-blue-800',
      price: 'Rp 199.000/bulan'
    },
    enterprise: {
      name: 'Enterprise',
      color: 'bg-purple-100 text-purple-800',
      price: 'Rp 999.000/bulan'
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const formatDate = (dateString) =>{
    if (!dateString) return 'Tidak terbatas';

    const date = new Date(dateString);
    if (isNaN(date.getTime())) return 'Tidak terbatas';
    return date.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
  };

  const fetchData = async () => {
    try {
      setLoading(true);
      
      // Ambil data user yang login
      const profileResponse = await authAPI.getProfile();
      setCurrentUser(profileResponse.data);

      // Ambil semua tim yang user tergabung
      const teamsResponse = await teamAPI.getAll();
      
      // Untuk setiap tim, ambil data subscription-nya
      const teamsWithSubscription = await Promise.all(
        teamsResponse.data.map(async (team) => {
          try {
            const subResponse = await subscriptionAPI.getSubscriptionDetail(team.id);
            return {
              ...team,
              subscription: subResponse.data
            };
          } catch (err) {
            console.error(`Error fetching subscription for team ${team.id}:`, err);
            return {
              ...team,
              subscription: null
            };
          }
        })
      );

      setTeams(teamsWithSubscription);
      setError(null);
    } catch (err) {
      setError('Gagal mengambil data subscription');
      console.error('Error fetching data:', err);
    } finally {
      setLoading(false);
    }
  };

  const isOwner = (team) => {
    return team.owner === currentUser?.username;
  };

  const getSubscriptionBadge = (packageType) => {
    const feature = SUBSCRIPTION_FEATURES[packageType] || SUBSCRIPTION_FEATURES.starter;
    return {
      name: feature.name,
      color: feature.color,
      price: feature.price
    };
  };

  const isSubscriptionExpired = (expiresAt) => {
    if (!expiresAt) return false;
    const now = new Date();
    const expDate = new Date(expiresAt);
    return now > expDate;
  }

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">Memuat data subscription...</p>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <div className="bg-indigo-600 p-3 rounded-lg">
              <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            </div>
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Subscription</h1>
              <p className="text-gray-600 mt-1">
                Kelola paket subscription tim Anda
              </p>
            </div>
          </div>
        </div>


        {/* Error Alert */}
        {error && (
          <div className="bg-red-50 border-l-4 border-red-400 p-4 rounded">
            <div className="flex">
              <svg className="h-5 w-5 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <p className="ml-3 text-sm text-red-700">{error}</p>
            </div>
          </div>
        )}

        {/* Teams Grid */}
        {teams.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-lg shadow-sm">
            <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <h3 className="mt-2 text-sm font-medium text-gray-900">Tidak ada tim</h3>
            <p className="mt-1 text-sm text-gray-500">Anda belum tergabung dalam tim apapun.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {teams.map((team) => {
              if (!team.subscription) return null;
              
              const badge = getSubscriptionBadge(team.subscription.package);
              const expiresDate = formatDate(team.subscription.expires_at);
              const isExpired = isSubscriptionExpired(team.subscription.expires_at);

              return (
                <div
                  key={team.id}
                  className="bg-white overflow-hidden shadow-sm rounded-lg hover:shadow-md transition-shadow"
                >
                  <div className="p-6">
                    {/* Header Card */}
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center">
                        <div className="bg-indigo-100 rounded-lg p-3">
                          <svg className="w-6 h-6 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                        </div>
                      </div>
                      {isOwner(team) ? (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                          Owner
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                          Member
                        </span>
                      )}
                    </div>
                    
                    {/* Team Name */}
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">
                      {team.name_team}
                    </h3>
                    
                    {/* Owner Info */}
                    <p className="text-sm text-gray-600 mb-3">
                      Owner: {team.owner}
                    </p>

                    {/* Subscription Badge */}
                    <div className="mb-4">
                      <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${badge.color}`}>
                        <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                        </svg>
                        Paket {badge.name}
                      </span>
                    </div>

                    {/* Subscription Info */}
                    <div className={`rounded-lg p-3 mb-4 ${isExpired ? 'bg-red-50' : 'bg-gray-50'}`}>
                      <div className={`flex items-center text-xs mb-1 ${isExpired ? 'text-red-600' : 'text-gray-600'}`}>
                        <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                        <span className="font-medium">
                          {team.subscription.package === 'starter' ? 'Berlaku:' : 'Berlaku hingga:'}
                        </span>
                        <span className="ml-1 font-semibold">
                          {expiresDate}
                        </span>
                      </div>
                      <div className="flex items-center text-xs text-gray-600">
                        <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          {isExpired ? (
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                          ) : (
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                          )}
                        </svg>
                        <span className={isExpired ? 'text-red-600 font-medium' : ''}>
                          Status: {isExpired ? 'Berakhir' : (team.subscription.active ? 'Aktif' : 'Tidak Aktif')}
                        </span>
                      </div>
                    </div>

                    {/* Expired Warning */}
                    {isExpired && team.subscription.package !== 'starter' && (
                      <div className="bg-yellow-50 border-l-2 border-yellow-400 p-2 mb-3 rounded">
                        <p className="text-xs text-yellow-800">
                          ⚠️ Paket telah berakhir. Segera perpanjang!
                        </p>
                      </div>
                    )}

                    {/* Action Buttons */}
                    {isOwner(team) ? (
                      <div className="flex items-center space-x-2">
                        <Link
                          to={`/subscription/${team.id}/detail`}
                          className="flex-1 inline-flex justify-center items-center px-3 py-2 border border-gray-300 shadow-sm text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-colors"
                        >
                          <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                          </svg>
                          Detail
                        </Link>
                        <Link
                          to={`/subscription/${team.id}/upgrade`}
                          className="flex-1 inline-flex justify-center items-center px-3 py-2 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-colors"
                        >
                          <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16V4m0 0L3 8m4-4l4 4m6 0v12m0 0l4-4m-4 4l-4-4" />
                          </svg>
                          {isExpired ? 'Perpanjang' : 'Upgrade'}
                        </Link>
                      </div>
                    ) : (
                      <Link
                        to={`/subscription/${team.id}/detail`}
                        className="w-full inline-flex justify-center items-center px-3 py-2 border border-gray-300 shadow-sm text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-colors"
                      >
                        <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                        </svg>
                        Lihat Detail
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Info Box */}
        <div className="bg-blue-50 border-l-4 border-blue-400 p-4 rounded">
          <div className="flex">
            <svg className="h-5 w-5 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <div className="ml-3">
              <p className="text-sm text-blue-700">
                <span className="font-medium">Info:</span> Hanya owner tim yang dapat melihat detail subscription dan melakukan upgrade/downgrade paket.
              </p>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default SubscriptionPage;