import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import DashboardLayout from '../components/DashboardLayout';
import { subscriptionAPI, teamAPI } from '../services/api';
import Swal from 'sweetalert2';

const SubscriptionDetailPage = () => {
  const { teamId } = useParams();
  const navigate = useNavigate();
  const [subscription, setSubscription] = useState(null);
  const [team, setTeam] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const SUBSCRIPTION_RULES = {
    starter: {
      name: 'Starter',
      price: { monthly: 'Gratis', yearly: 'Gratis'},
      color: 'bg-gray-100 text-gray-800',
      features: [
        { name: 'Survei per bulan', value: '3' },
        { name: 'Respons per survei', value: '100' },
        { name: 'Anggota tim', value: '1' },
        { name: 'Custom branding', value: '❌' },
        { name: 'Logic kondisional', value: '❌' },
        { name: 'API & Webhook', value: '❌' },
        { name: 'Format export', value: 'CSV' },
        { name: 'Support', value: 'Komunitas' }
      ]
    },
    pro: {
      name: 'Pro',
      price: { monthly: 'Rp 100.000', yearly: 'Rp 1.000.000'},
      color: 'bg-blue-100 text-blue-800',
      features: [
        { name: 'Survei per bulan', value: '50' },
        { name: 'Respons per survei', value: '5.000' },
        { name: 'Anggota tim', value: '10' },
        { name: 'Custom branding', value: '✅' },
        { name: 'Logic kondisional', value: '✅' },
        { name: 'API & Webhook', value: '✅' },
        { name: 'Format export', value: 'CSV, JSON' },
        { name: 'Support', value: 'Email' }
      ]
    },
    enterprise: {
      name: 'Enterprise',
      price: { monthly: 'Rp 200.000', yearly: 'Rp 2.000.000'},
      color: 'bg-purple-100 text-purple-800',
      features: [
        { name: 'Survei per bulan', value: 'Unlimited' },
        { name: 'Respons per survei', value: '50.000' },
        { name: 'Anggota tim', value: '50' },
        { name: 'Custom branding', value: '✅' },
        { name: 'Logic kondisional', value: '✅' },
        { name: 'API & Webhook', value: '✅' },
        { name: 'Format export', value: 'CSV, JSON, PDF' },
        { name: 'Support', value: 'Priority' }
      ]
    }
  };

  useEffect(() => {
    fetchSubscriptionDetail();
  }, [teamId]);

  //ambil detail subscription
  const fetchSubscriptionDetail = async () => {
    try {
      setLoading(true);
      const subResponse = await subscriptionAPI.getSubscriptionDetail(teamId);
      
      setSubscription(subResponse.data); //simpan ke state
      setTeam({ 
        id: teamId, 
        name_team: subResponse.data.team_name 
      });
      setError(null);
    } catch (err) {
      if (err.response?.status === 403) {
        Swal.fire({
          icon: 'error',
          title: 'Akses Ditolak',
          text: 'Hanya owner tim yang dapat melihat detail subscription',
          confirmButtonText: 'Kembali',
          customClass: {
            confirmButton: 'swal-error-btn'
          }
        }).then(() => {
          navigate('/subscription');
        });
      } else {
        setError('Gagal mengambil detail subscription');
      }
      console.error('Error fetching subscription detail:', err);
    } finally {
      setLoading(false);
    }
  };

  const isSubscriptionExpired = () => {
    //jika tidak punya subscription atau expired
    if (!subscription || !subscription.expires_at) return false;
    const now = new Date();
    const expiresAt = new Date(subscription.expires_at);
    return now > expiresAt;
  };

  const formatDate = (dateString) => {
    // Handle null or invalid dates
    if (!dateString) return 'Tidak terbatas';
    
    const date = new Date(dateString);
    // Check if date is valid
    if (isNaN(date.getTime())) return 'Tidak terbatas';
    
    return date.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
  };

  const handleRenew = async () => {
    const result = await Swal.fire({
      title: 'Perpanjang Paket',
      html: `
        <div class="text-left">
          <p class="mb-2">Apakah Anda yakin ingin memperpanjang paket <strong>${subscription.package.toUpperCase()}</strong>?</p>
          <p class="text-sm text-gray-600 mt-3">Paket akan diperpanjang dengan billing cycle yang sama (${subscription.billing_cycle === 'monthly' ? 'Bulanan' : 'Tahunan'})</p>
        </div>
      `,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Ya, Perpanjang',
      cancelButtonText: 'Batal',
      customClass: {
        confirmButton: 'swal-success-btn',
        cancelButton: 'swal2-cancel'
      }
    });

    if (result.isConfirmed) {
      navigate(`/subscription/${teamId}/upgrade`);
    }
  };

  const handleDowngrade = async () => {
    const result = await Swal.fire({
      title: '⚠️ Konfirmasi Downgrade',
      html: `
        <div class="text-left">
          <p class="mb-3">Apakah Anda yakin ingin downgrade ke paket <strong>STARTER (Gratis)</strong>?</p>
          <p class="text-sm text-gray-600 mb-2">Anda akan kehilangan fitur:</p>
          <ul class="text-sm text-red-600 list-disc list-inside space-y-1">
            <li>Custom branding</li>
            <li>Logic kondisional</li>
            <li>API & Webhook</li>
            <li>Limit survey: 3 per bulan</li>
            <li>Limit respons: 100 per survey</li>
          </ul>
        </div>
      `,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Ya, Downgrade',
      cancelButtonText: 'Batal',
      customClass: {
        confirmButton: 'swal-warning-btn',
        cancelButton: 'swal2-cancel'
      }
    });

    if (result.isConfirmed) {
      try {
        Swal.fire({
          title: 'Memproses...',
          html: 'Mohon tunggu sebentar',
          allowOutsideClick: false,
          didOpen: () => {
            Swal.showLoading();
          }
        });

        await subscriptionAPI.downgradeSubscription(teamId);

        await Swal.fire({
          icon: 'success',
          title: 'Berhasil!',
          text: 'Paket berhasil di-downgrade ke Starter (Gratis)',
          confirmButtonText: 'OK',
          customClass: {
            confirmButton: 'swal-success-btn'
          }
        });

        fetchSubscriptionDetail();
      } catch (err) {
        console.error('Error downgrade:', err);
        Swal.fire({
          icon: 'error',
          title: 'Gagal!',
          text: err.response?.data?.message || err.response?.data?.error || 'Gagal melakukan downgrade',
          confirmButtonText: 'OK',
          customClass: {
            confirmButton: 'swal-error-btn'
          }
        });
      }
    }
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">Memuat detail subscription...</p>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  if (!subscription || !team) {
    return (
      <DashboardLayout>
        <div className="text-center py-12">
          <p className="text-gray-600">Data tidak ditemukan</p>
        </div>
      </DashboardLayout>
    );
  }

  const packageInfo = SUBSCRIPTION_RULES[subscription.package];
  const expiresDate = formatDate(subscription.expires_at);
  const startedDate = formatDate(subscription.started_at);
  const displayPrice = packageInfo.price[subscription.billing_cycle];
  const isExpired = isSubscriptionExpired();

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-start justify-between">
            <div className="space-y-3">
                <Link
                  to="/subscription"
                  className="inline-flex items-center text-gray-600 hover:text-gray-900"
                >
                  <svg className="w-5 h-5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                  </svg>
                  Kembali ke Subscription Tim
                </Link>

                <div>
                  <h1 className="text-2xl font-bold text-gray-900">Detail Subscription</h1>
                  <p className="mt-1 text-sm text-gray-600">{team.name_team}</p>
                </div>
            </div>

            <div className="flex gap-2">
              <Link
                to={`/subscription/${teamId}/transactions`}
                className="inline-flex items-center px-4 py-2 border border-gray-300 rounded-lg shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
              >
                <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                Riwayat Transaksi
              </Link>
              <Link
                to={`/subscription/${teamId}/upgrade`}
                className="inline-flex items-center px-4 py-2 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
              >
                <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16V4m0 0L3 8m4-4l4 4m6 0v12m0 0l4-4m-4 4l-4-4" />
                </svg>
                Ubah Paket
              </Link>
            </div>
        </div>

        {/* Expired Warning */}
        {isExpired && subscription.package !== 'starter' && (
          <div className="bg-red-50 border-l-4 border-red-400 p-4 rounded">
            <div className="flex">
              <svg className="h-5 w-5 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              <div className="ml-3">
                <p className="text-sm text-red-700">
                  <span className="font-medium">Peringatan:</span> Paket subscription Anda telah berakhir pada {expiresDate}. Silakan perpanjang atau downgrade ke paket Starter.
                </p>
              </div>
            </div>
          </div>
        )}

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

        {/* Current Package Card */}
        <div className="bg-white shadow-sm rounded-lg overflow-hidden">
          <div className="p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-lg font-semibold text-gray-900">Paket Aktif</h2>
                <p className="text-sm text-gray-600">Informasi paket subscription Anda saat ini</p>
              </div>
              <span className={`inline-flex items-center px-4 py-2 rounded-full text-base font-medium ${packageInfo.color}`}>
                {packageInfo.name}
              </span>
            </div>

            {/* Subscription Status */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
              <div className="bg-gray-50 rounded-lg p-4">
                <div className="flex items-center text-sm text-gray-600 mb-1">
                  <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  Harga
                </div>
                <p className="text-lg font-semibold text-gray-900">
                  {displayPrice}
                  {subscription.package !== 'starter' && `/${subscription.billing_cycle === 'monthly' ? 'bulan' : 'tahun'}`}
                </p>
              </div>

              <div className="bg-gray-50 rounded-lg p-4">
                <div className="flex items-center text-sm text-gray-600 mb-1">
                  <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  Mulai
                </div>
                <p className="text-lg font-semibold text-gray-900">{startedDate}</p>
              </div>

              <div className="bg-gray-50 rounded-lg p-4">
                <div className="flex items-center text-sm text-gray-600 mb-1">
                  <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  Berakhir
                </div>
                <p className={`text-lg font-semibold ${isExpired ? 'text-red-600' : subscription.package === 'starter' ? 'text-green-600' : 'text-gray-900'}`}>
                  {expiresDate}
                </p>
              </div>
            </div>

            {/* Status Badge */}
            <div className={`flex items-center justify-between p-4 rounded-lg ${
              isExpired ? 'bg-red-50' : 'bg-green-50'
            }`}>
              <div className="flex items-center">
                <svg className={`w-5 h-5 mr-2 ${isExpired ? 'text-red-500' : 'text-green-500'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  {isExpired ? (
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  ) : (
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  )}
                </svg>
                <span className={`text-sm font-medium ${isExpired ? 'text-red-800' : 'text-green-800'}`}>
                  Status: {isExpired ? 'Berakhir' : (subscription.active ? 'Aktif' : 'Tidak Aktif')}
                </span>
              </div>
              <span className={`text-xs ${isExpired ? 'text-red-700' : 'text-green-700'}`}>
                Siklus: {subscription.billing_cycle === 'monthly' ? 'Bulanan' : 'Tahunan'}
              </span>
            </div>
          </div>
        </div>

        {/* Features List */}
        <div className="bg-white shadow-sm rounded-lg overflow-hidden">
          <div className="p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Fitur Paket {packageInfo.name}</h2>
            <div className="space-y-3">
              {packageInfo.features.map((feature, index) => (
                <div key={index} className="flex items-center justify-between py-3 border-b border-gray-200 last:border-b-0">
                  <span className="text-sm font-medium text-gray-700">{feature.name}</span>
                  <span className="text-sm font-semibold text-gray-900">{feature.value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default SubscriptionDetailPage;