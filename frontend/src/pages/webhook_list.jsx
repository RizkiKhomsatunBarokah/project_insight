import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import DashboardLayout from '../components/DashboardLayout';
import { webhookAPI, teamAPI } from '../services/api';
import Swal from 'sweetalert2';

const WebhookList = () => {
  const navigate = useNavigate();
  const [webhooks, setWebhooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterEvent, setFilterEvent] = useState('all');
  const [message, setMessage] = useState({ type: '', text: '' });
  const [selectedTeam, setSelectedTeam] = useState(null);
  const [userRole, setUserRole] = useState(null);
  const [subscriptionExpired, setSubscriptionExpired] = useState(false);

  //daftar event
  const eventChoices = [
    { value: 'response.new', label: 'Response Created' },
    { value: 'survey.published', label: 'Survey Published' },
    { value: 'survey.closed', label: 'Survey Closed' },
    { value: 'respondent.create', label: 'Respondent Created' }
  ];

  useEffect(() => {
    checkTeamSelection();
  }, []);

  const checkTeamSelection = async () => {
    //ambil data dari local
    const teamId = localStorage.getItem('selected_webhook_team_id');
    const teamRole = localStorage.getItem('selected_webhook_team_role');
    const teamName = localStorage.getItem('selected_webhook_team_name');

    //jika user tidak memilih tim
    if (!teamId || !teamRole) {
      navigate('/webhooks');
      return;
    }

    setUserRole(teamRole); //simpan role user ke state
    console.log('Role dari localStorage:', teamRole);

    try {
      const teamResponse = await teamAPI.getById(teamId); //ambil detail tim dari api
      setSelectedTeam(teamResponse.data); //simpan ke state
      fetchWebhooks(teamId); //lanjut fetch daftar webhook milik tim
    } catch (error) {
      console.error('Error fetching team:', error);
      setMessage({ type: 'error', text: 'Gagal memuat data tim' });
      setLoading(false);
    }
  };

  const fetchWebhooks = async (teamId) => {
    try {
      // Kirim team_id sebagai query parameter
      const response = await webhookAPI.getAll(`?team_id=${teamId}`);
      
      // Filter webhooks by team
      const teamWebhooks = response.data.filter(
        webhook => webhook.team === parseInt(teamId)
      );
      setWebhooks(teamWebhooks); //simpan ke state
      setSubscriptionExpired(false);
    } catch (error) {
      console.error('Error fetching webhooks:', error);
      
      // Cek apakah error karena subscription expired
      if (error.response?.status === 403) {
        const errorMessage = error.response?.data?.detail || 'Subscription telah berakhir';
        setSubscriptionExpired(true);
        setMessage({ 
          type: 'error', 
          text: errorMessage
        });
        setWebhooks([]);
      } else {
        setMessage({ type: 'error', text: 'Gagal memuat data webhook' });
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id, url) => {
    const confirmResult = await Swal.fire({
      title: 'Hapus Webhook?',
      text: `Apakah Anda yakin ingin menghapus webhook ini?`,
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
      await webhookAPI.delete(id);
      await Swal.fire({
        title: 'Berhasil!',
        text: 'Webhook berhasil dihapus.',
        icon: 'success',
        confirmButtonText: 'OK',
        customClass: {
          confirmButton: 'swal-success-btn',
        },
      });
      const teamId = localStorage.getItem('selected_webhook_team_id');
      fetchWebhooks(teamId);
    } catch (error) {
      await Swal.fire({
        title: 'Gagal!',
        text: error.response?.data?.detail || 'Gagal menghapus webhook.',
        icon: 'error',
        confirmButtonText: 'Tutup',
        customClass: {
          confirmButton: 'swal-error-btn',
        },
      });
      console.error('Error deleting webhook:', error);
    }
  };

  const handleCopySecret = (secret) => {
    navigator.clipboard.writeText(secret);
    Swal.fire({
      title: 'Berhasil!',
      text: 'Secret key disalin ke clipboard',
      icon: 'success',
      timer: 2000,
      showConfirmButton: false,
    });
  };

  const handleChangeTeam = () => {
    localStorage.removeItem('selected_webhook_team_id');
    localStorage.removeItem('selected_webhook_team_role');
    localStorage.removeItem('selected_webhook_team_name');
    navigate('/webhooks');
  };

  const getEventBadge = (event) => {
    const eventConfig = {
      'response.new': { bg: 'bg-blue-100', text: 'text-blue-800', label: 'Response Created' },
      'survey.published': { bg: 'bg-green-100', text: 'text-green-800', label: 'Survey Published' },
      'survey.closed': { bg: 'bg-red-100', text: 'text-red-800', label: 'Survey Closed' },
      'respondent.create': { bg: 'bg-purple-100', text: 'text-purple-800', label: 'Respondent Created' }
    };
    const config = eventConfig[event] || { bg: 'bg-gray-100', text: 'text-gray-800', label: event };
    return (
      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${config.bg} ${config.text}`}>
        {config.label}
      </span>
    );
  };

  const formatDate = (dateString) => {
    if (!dateString) return '-';
    const date = new Date(dateString);
    return date.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const filteredWebhooks = webhooks.filter(webhook => {
    const matchEvent = filterEvent === 'all' || webhook.event === filterEvent;
    const matchSearch = webhook.url.toLowerCase().includes(searchQuery.toLowerCase());
    return matchEvent && matchSearch;
  });

  // Role-based permissions
  const canCreate = userRole === 'manager' || userRole === 'integrator';
  const canEdit = userRole === 'manager' || userRole === 'integrator';
  const canDelete = userRole === 'manager' || userRole === 'integrator';
  const canView = true; // Semua role bisa view

  const getRoleBadge = () => {
    const badges = {
      owner: { bg: 'bg-purple-100', text: 'text-purple-800', label: 'Owner - View Only' },
      manager: { bg: 'bg-blue-100', text: 'text-blue-800', label: 'Manager - Full Access' },
      integrator: { bg: 'bg-green-100', text: 'text-green-800', label: 'API Integrator - Full Access' }
    };
    return badges[userRole] || { bg: 'bg-gray-100', text: 'text-gray-800', label: 'Unknown' };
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
            <h1 className="text-2xl font-bold text-gray-900">Webhook</h1>
            <p className="text-gray-600">Kelola webhook untuk event tim Anda</p>
          </div>
          {canCreate && !subscriptionExpired && (
            <button
              onClick={() => navigate('/webhooks/create')}
              className="inline-flex items-center px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
            >
              <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Buat Webhook Baru
            </button>
          )}
        </div>
      </div>

      {/* Subscription Expired Alert */}
      {subscriptionExpired && (
        <div className="mb-6 px-6 py-4 rounded-lg bg-red-50 border-l-4 border-red-500">
          <div className="flex items-start">
            <svg className="w-6 h-6 text-red-500 mr-3 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            <div className="flex-1">
              <h3 className="text-sm font-semibold text-red-800 mb-1">
                Akses Webhook Dibatasi
              </h3>
              <p className="text-sm text-red-700">
                {message.text}
              </p>
              <p className="text-sm text-red-600 mt-2">
                Hubungi owner tim untuk memperpanjang paket subscription.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Regular Message Alert */}
      {message.text && !subscriptionExpired && (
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

      {/* Filters - Hidden when subscription expired */}
      {!subscriptionExpired && (
        <div className="bg-white rounded-lg shadow-sm p-4 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <input
              type="text"
              placeholder="Cari webhook URL..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
            />
            <select
              value={filterEvent}
              onChange={(e) => setFilterEvent(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
            >
              <option value="all">Semua Event</option>
              {eventChoices.map(event => (
                <option key={event.value} value={event.value}>{event.label}</option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* Webhook List or Empty State */}
      {!subscriptionExpired && (
        <>
          {filteredWebhooks.length === 0 ? (
            <div className="bg-white rounded-lg shadow-sm p-12 text-center">
              <svg className="mx-auto h-16 w-16 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
              <h3 className="mt-4 text-lg font-medium text-gray-900">Belum ada webhook</h3>
              <p className="mt-2 text-sm text-gray-500">
                {canCreate ? 'Mulai dengan membuat webhook pertama untuk tim ini' : 'Tidak ada webhook yang tersedia untuk tim ini'}
              </p>
              {canCreate && (
                <button
                  onClick={() => navigate('/webhooks/create')}
                  className="mt-6 inline-flex items-center px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
                >
                  <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                  Buat Webhook Baru
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {filteredWebhooks.map((webhook) => (
                <div key={webhook.id} className="bg-white rounded-lg shadow-sm hover:shadow-md transition-shadow">
                  <div className="p-6">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-3">
                          {getEventBadge(webhook.event)}
                        </div>
                        
                        {/* URL */}
                        <div className="mb-3">
                          <label className="text-xs font-medium text-gray-500 uppercase tracking-wide">URL</label>
                          <p className="text-sm text-gray-900 font-mono bg-gray-50 px-3 py-2 rounded mt-1 break-all">
                            {webhook.url}
                          </p>
                        </div>

                        {/* Secret Key */}
                        <div className="mb-3">
                          <label className="text-xs font-medium text-gray-500 uppercase tracking-wide">Secret Key</label>
                          <div className="flex items-center gap-2 mt-1">
                            <p className="text-sm text-gray-900 font-mono bg-gray-50 px-3 py-2 rounded flex-1 truncate">
                              {webhook.secret}
                            </p>
                            <button
                              onClick={() => handleCopySecret(webhook.secret)}
                              className="p-2 text-gray-600 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                              title="Copy Secret"
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                              </svg>
                            </button>
                          </div>
                        </div>

                        {/* Created Date */}
                        <div className="flex items-center text-sm text-gray-500">
                          <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                          </svg>
                          <span>Dibuat: {formatDate(webhook.created_at)}</span>
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex items-center gap-2 ml-4">
                        {canEdit && (
                          <button
                            onClick={() => navigate(`/webhooks/${webhook.id}/edit`)}
                            className="p-2 text-gray-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                            title="Edit"
                          >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                            </svg>
                          </button>
                        )}
                        {canDelete && (
                          <button
                            onClick={() => handleDelete(webhook.id, webhook.url)}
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
        </>
      )}
    </DashboardLayout>
  );
};

export default WebhookList;