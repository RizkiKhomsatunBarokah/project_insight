import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import DashboardLayout from '../components/DashboardLayout';
import { subscriptionAPI } from '../services/api';
import Swal from 'sweetalert2';

const SubscriptionUpgradePage = () => {
  const { teamId } = useParams();
  const navigate = useNavigate();
  const [subscription, setSubscription] = useState(null);
  const [team, setTeam] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedPackage, setSelectedPackage] = useState('');
  const [billingCycle, setBillingCycle] = useState('monthly');
  const [submitting, setSubmitting] = useState(false);

  const PACKAGES = {
    starter: {
      name: 'Starter',
      price: { monthly: 0, yearly: 0 },
      description: 'Cocok untuk individu yang baru memulai',
      color: 'border-gray-300',
      features: [
        '3 survei per bulan',
        '100 respons per survei',
        '1 anggota tim',
        'Export CSV',
        'Support komunitas',
        'Fitur dasar'
      ]
    },
    pro: {
      name: 'Pro',
      price: { monthly: 100000, yearly: 1000000 },
      description: 'Untuk tim kecil hingga menengah',
      color: 'border-blue-500',
      popular: true,
      features: [
        '50 survei per bulan',
        '5.000 respons per survei',
        '10 anggota tim',
        'Custom branding',
        'Logic kondisional',
        'API & Webhook',
        'Export CSV & JSON',
        'Support email',
        'Add-on tersedia'
      ]
    },
    enterprise: {
      name: 'Enterprise',
      price: { monthly: 200000, yearly: 2000000 },
      description: 'Untuk organisasi besar dengan kebutuhan khusus',
      color: 'border-purple-500',
      features: [
        'Survei unlimited',
        '50.000 respons per survei',
        '50 anggota tim',
        'Custom branding',
        'Logic kondisional',
        'API & Webhook',
        'Export CSV, JSON & PDF',
        'Priority support',
        'Add-ons included',
        'Dedicated account manager'
      ]
    }
  };

  useEffect(() => {
    fetchData();
  }, [teamId]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const subResponse = await subscriptionAPI.getSubscriptionDetail(teamId);
      
      setSubscription(subResponse.data);
      setTeam({ 
        id: teamId, 
        name_team: subResponse.data.team_name 
      });
      setSelectedPackage(subResponse.data.package);
      setBillingCycle(subResponse.data.billing_cycle);
    } catch (err) {
      console.error('Error fetching data:', err);
      
      if (err.response?.status === 403) {
        Swal.fire({
          icon: 'error',
          title: 'Akses Ditolak',
          text: 'Hanya owner tim yang dapat mengubah subscription',
          confirmButtonText: 'Kembali'
        }).then(() => navigate('/subscription'));
      } else if (err.response?.status === 404) {
        Swal.fire({
          icon: 'error',
          title: 'Subscription Tidak Ditemukan',
          text: 'Data subscription tidak ditemukan',
          confirmButtonText: 'Kembali'
        }).then(() => navigate('/subscription'));
      } else {
        Swal.fire({
          icon: 'error',
          title: 'Error',
          text: err.response?.data?.message || 'Gagal mengambil data subscription'
        });
      }
    } finally {
      setLoading(false);
    }
  };

  const formatPrice = (price) => {
    if (price === 0) return 'Gratis';
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0
    }).format(price);
  };

  const isSubscriptionExpired = () => {
    if (!subscription.expires_at) return false;
    return new Date() > new Date(subscription.expires_at);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    // PERBAIKAN: Hapus validasi "tidak ada perubahan" di sini
    // Biarkan backend yang menentukan apakah ini perpanjangan atau tidak ada perubahan
    
    const packageOrder = ['starter', 'pro', 'enterprise'];
    const currentIndex = packageOrder.indexOf(subscription.package);
    const newIndex = packageOrder.indexOf(selectedPackage);
    const isPackageChange = currentIndex !== newIndex;
    const isBillingCycleChange = subscription.billing_cycle !== billingCycle;
    const isExpired = isSubscriptionExpired();

    // CASE 1: Paket sama + billing cycle sama
    if (!isPackageChange && !isBillingCycleChange) {
      if (isExpired) {
        // Paket expired, ini adalah perpanjangan
        const result = await Swal.fire({
          title: 'Perpanjang Paket',
          html: `
            <div class="text-left">
              <p class="mb-2">Anda akan memperpanjang paket:</p>
              <p class="mb-2"><strong>${PACKAGES[selectedPackage].name}</strong> (${billingCycle === 'monthly' ? 'Bulanan' : 'Tahunan'})</p>
              ${PACKAGES[selectedPackage].price[billingCycle] > 0 ? 
                `<p class="mt-4 text-lg"><strong>Total: ${formatPrice(PACKAGES[selectedPackage].price[billingCycle])}</strong></p>` : 
                '<p class="mt-2 text-green-600">Paket gratis - langsung aktif</p>'
              }
            </div>
          `,
          icon: 'question',
          showCancelButton: true,
          confirmButtonText: PACKAGES[selectedPackage].price[billingCycle] > 0 ? 'Lanjut ke Pembayaran' : 'Ya, Perpanjang',
          cancelButtonText: 'Batal'
        });

        if (!result.isConfirmed) return;
      } else {
        // Paket masih aktif dan tidak ada perubahan
        Swal.fire({
          icon: 'info',
          title: 'Tidak Ada Perubahan',
          text: 'Paket yang dipilih sama dengan paket saat ini dan masih aktif'
        });
        return;
      }
    }

    // CASE 2: Validasi billing cycle change (yearly ke monthly saat masih aktif)
    if (!isPackageChange && isBillingCycleChange) {
      if (subscription.billing_cycle === 'yearly' && billingCycle === 'monthly' && !isExpired) {
        const expiresDate = new Date(subscription.expires_at).toLocaleDateString('id-ID', {
          day: 'numeric',
          month: 'long',
          year: 'numeric'
        });

        Swal.fire({
          icon: 'warning',
          title: 'Tidak Dapat Mengubah ke Bulanan',
          html: `
            <div class="text-left">
              <p class="mb-2">Paket tahunan Anda masih aktif hingga:</p>
              <p class="font-bold text-lg mb-3">${expiresDate}</p>
              <p class="text-sm text-gray-600">Perubahan ke siklus bulanan hanya bisa dilakukan setelah masa aktif paket berakhir.</p>
            </div>
          `
        });
        return;
      }
    }

    // CASE 3: Validasi downgrade jika paket masih aktif
    const isDowngrade = isPackageChange && newIndex < currentIndex;
    if (isDowngrade && !isExpired) {
      const expiresDate = new Date(subscription.expires_at).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      });
      
      Swal.fire({
        icon: 'warning',
        title: 'Tidak Dapat Downgrade',
        html: `
          <div class="text-left">
            <p class="mb-2">Paket saat ini masih aktif hingga:</p>
            <p class="font-bold text-lg mb-3">${expiresDate}</p>
            <p class="text-sm text-gray-600">Downgrade hanya dapat dilakukan setelah masa aktif paket berakhir.</p>
          </div>
        `
      });
      return;
    }

    const prices = {
      starter: { monthly: 0, yearly: 0 },
      pro: { monthly: 100000, yearly: 1000000 },
      enterprise: { monthly: 200000, yearly: 2000000 }
    };
    const amount = prices[selectedPackage][billingCycle];

    // Untuk downgrade, validasi dulu di backend
    if (isDowngrade) {
      Swal.fire({
        title: 'Memvalidasi perubahan...',
        html: 'Mohon tunggu sebentar',
        allowOutsideClick: false,
        didOpen: () => {
          Swal.showLoading();
        }
      });

      try {
        const response = await subscriptionAPI.updateSubscription(teamId, {
          package: selectedPackage,
          billing_cycle: billingCycle
        });

        Swal.close();

        if (amount === 0) {
          await Swal.fire({
            icon: 'success',
            title: 'Berhasil!',
            text: response.data.message || 'Paket berhasil diubah'
          });
          navigate(`/subscription/${teamId}/detail`);
        } else {
          await handlePayment(response);
        }
        
      } catch (err) {
        console.error('Validation error:', err);
        
        const errorData = err.response?.data;
        
        if (errorData?.requirements && Array.isArray(errorData.requirements)) {
          const requirementsList = errorData.requirements
            .map(req => `• ${req}`)
            .join('<br>');
          
          Swal.fire({
            icon: 'error',
            title: errorData.detail || 'Tidak Dapat Downgrade',
            html: `
              <div class="text-left">
                <p class="mb-3 text-gray-700">Persyaratan yang harus dipenuhi:</p>
                <div class="text-sm text-gray-600 space-y-1">
                  ${requirementsList}
                </div>
              </div>
            `
          });
        } else {
          const errorMessage = errorData?.error || 
                            errorData?.message || 
                            errorData?.detail || 
                            'Terjadi kesalahan saat mengubah paket';
          
          Swal.fire({
            icon: 'error',
            title: 'Gagal!',
            text: errorMessage
          });
        }
      }
      return;
    }

    // Untuk upgrade atau perubahan lainnya, tampilkan konfirmasi
    let confirmTitle = 'Konfirmasi Perubahan';
    let confirmMessage = '';
    
    if (isPackageChange) {
      const changeType = newIndex > currentIndex ? 'Upgrade' : 'Perubahan';
      confirmTitle = `${changeType} Paket`;
      confirmMessage = `
        <div class="text-left">
          <p class="mb-2">${changeType} paket:</p>
          <p class="mb-2"><strong>${subscription.package.toUpperCase()}</strong> → <strong>${selectedPackage.toUpperCase()}</strong></p>
          <p class="mb-2">Siklus billing: <strong>${billingCycle === 'monthly' ? 'Bulanan' : 'Tahunan'}</strong></p>
          ${amount > 0 ? `<p class="mt-4 text-lg"><strong>Total: ${formatPrice(amount)}</strong></p>` : ''}
        </div>
      `;
    } else if (isBillingCycleChange) {
      confirmTitle = 'Ubah Siklus Billing';
      confirmMessage = `
        <div class="text-left">
          <p class="mb-2">Paket: <strong>${PACKAGES[selectedPackage].name}</strong></p>
          <p class="mb-2">Siklus: <strong>${subscription.billing_cycle === 'monthly' ? 'Bulanan' : 'Tahunan'}</strong> → <strong>${billingCycle === 'monthly' ? 'Bulanan' : 'Tahunan'}</strong></p>
          ${amount > 0 ? `<p class="mt-4 text-lg"><strong>Total: ${formatPrice(amount)}</strong></p>` : ''}
        </div>
      `;
    }

    const result = await Swal.fire({
      title: confirmTitle,
      html: confirmMessage,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: amount > 0 ? 'Lanjut ke Pembayaran' : 'Ya, Konfirmasi',
      cancelButtonText: 'Batal'
    });

    if (result.isConfirmed) {
      try {
        setSubmitting(true);
        const response = await subscriptionAPI.updateSubscription(teamId, {
          package: selectedPackage,
          billing_cycle: billingCycle
        });

        if (amount > 0) {
          await handlePayment(response);
        } else {
          await Swal.fire({
            icon: 'success',
            title: 'Berhasil!',
            text: response.data.message || 'Paket berhasil diubah'
          });
          navigate(`/subscription/${teamId}/detail`);
        }
      } catch (err) {
        console.error('Error:', err);
        
        const errorData = err.response?.data;
        const errorMessage = errorData?.error || 
                          errorData?.message || 
                          errorData?.detail || 
                          'Terjadi kesalahan saat mengubah paket';
        
        Swal.fire({
          icon: 'error',
          title: 'Gagal!',
          text: errorMessage
        });
      } finally {
        setSubmitting(false);
      }
    }
  };

  const handlePayment = async (updateResponse) => {
    try {
      Swal.fire({
        title: 'Membuat Invoice...',
        html: 'Mohon tunggu sebentar',
        allowOutsideClick: false,
        didOpen: () => {
          Swal.showLoading();
        }
      });

      const payResponse = await subscriptionAPI.paySubscription(teamId);

      if (payResponse.data.status === 'invoice_created' && payResponse.data.invoice_url) {
        await Swal.fire({
          icon: 'success',
          title: 'Invoice Berhasil Dibuat!',
          html: `
            <p>Anda akan diarahkan ke halaman pembayaran.</p>
            <p class="mt-2 text-sm text-gray-600">Invoice ID: ${payResponse.data.invoice_id}</p>
          `,
          confirmButtonText: 'Lanjut Bayar',
          showCancelButton: true,
          cancelButtonText: 'Batal'
        }).then((result) => {
          if (result.isConfirmed) {
            window.location.href = payResponse.data.invoice_url;
          } else {
            navigate(`/subscription/${teamId}/detail`);
          }
        });
      } else if (payResponse.data.status === 'free_plan_activated') {
        await Swal.fire({
          icon: 'success',
          title: 'Berhasil!',
          text: updateResponse.data.message || 'Paket berhasil diubah'
        });
        navigate(`/subscription/${teamId}/detail`);
      }
    } catch (err) {
      console.error('Payment error:', err);
      Swal.fire({
        icon: 'error',
        title: 'Gagal Membuat Invoice',
        text: 'Terjadi kesalahan saat membuat invoice pembayaran'
      });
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

  if (!subscription || !team) {
    return (
      <DashboardLayout>
        <div className="text-center py-12">
          <p className="text-gray-600">Data tidak ditemukan</p>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <Link
          to={`/subscription/${teamId}/detail`}
          className="inline-flex items-center text-gray-600 hover:text-gray-900"
        >
          <svg className="w-5 h-5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          Kembali ke Detail Subscription
        </Link>
        
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Ubah Paket Subscription</h1>
          <p className="mt-1 text-sm text-gray-600">{team.name_team}</p>
        </div>

        <div className="bg-blue-50 border-l-4 border-blue-400 p-4 rounded">
          <div className="flex">
            <svg className="h-5 w-5 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <div className="ml-3">
              <p className="text-sm text-blue-700">
                <span className="font-medium">Paket Saat Ini:</span> {PACKAGES[subscription.package].name} ({subscription.billing_cycle === 'monthly' ? 'Bulanan' : 'Tahunan'})
              </p>
              {isSubscriptionExpired() && (
                <p className="text-sm text-red-700 mt-1">
                  <span className="font-medium">⚠️ Paket Anda telah berakhir.</span> Silakan perpanjang atau ubah paket.
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="bg-white shadow-sm rounded-lg p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Pilih Siklus Pembayaran</h2>
          <div className="flex space-x-4">
            <button
              onClick={() => setBillingCycle('monthly')}
              className={`flex-1 py-3 px-4 rounded-lg border-2 transition-all ${
                billingCycle === 'monthly'
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                  : 'border-gray-300 bg-white text-gray-700 hover:border-gray-400'
              }`}
            >
              <div className="text-center">
                <p className="font-semibold">Bulanan</p>
                <p className="text-sm mt-1">Bayar per bulan</p>
              </div>
            </button>
            <button
              onClick={() => setBillingCycle('yearly')}
              className={`flex-1 py-3 px-4 rounded-lg border-2 transition-all ${
                billingCycle === 'yearly'
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                  : 'border-gray-300 bg-white text-gray-700 hover:border-gray-400'
              }`}
            >
              <div className="text-center">
                <p className="font-semibold">Tahunan</p>
                <p className="text-sm mt-1">Hemat hingga 17%</p>
              </div>
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
            {Object.entries(PACKAGES).map(([key, pkg]) => {
              const isCurrentPackage = key === subscription.package;
              const isSelected = key === selectedPackage;
              
              return (
                <div
                  key={key}
                  onClick={() => setSelectedPackage(key)}
                  className={`relative bg-white rounded-lg shadow-sm border-2 cursor-pointer transition-all hover:shadow-md ${
                    isSelected ? `${pkg.color} shadow-lg` : 'border-gray-200'
                  } ${isCurrentPackage ? 'ring-2 ring-green-500' : ''}`}
                >
                  {pkg.popular && (
                    <div className="absolute top-0 right-0 -mt-3 -mr-3">
                      <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-blue-500 text-white">
                        Populer
                      </span>
                    </div>
                  )}
                  {isCurrentPackage && (
                    <div className="absolute top-0 left-0 -mt-3 -ml-3">
                      <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-green-500 text-white">
                        Paket Aktif
                      </span>
                    </div>
                  )}
                  
                  <div className="p-6">
                    <div className="text-center mb-4">
                      <h3 className="text-xl font-bold text-gray-900">{pkg.name}</h3>
                      <p className="text-sm text-gray-600 mt-1">{pkg.description}</p>
                      <div className="mt-4">
                        <span className="text-3xl font-bold text-gray-900">
                          {formatPrice(pkg.price[billingCycle])}
                        </span>
                        {pkg.price[billingCycle] > 0 && (
                          <span className="text-gray-600">
                            /{billingCycle === 'monthly' ? 'bulan' : 'tahun'}
                          </span>
                        )}
                      </div>
                    </div>

                    <ul className="space-y-3 mb-6">
                      {pkg.features.map((feature, index) => (
                        <li key={index} className="flex items-start">
                          <svg className="w-5 h-5 text-green-500 mr-2 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                          </svg>
                          <span className="text-sm text-gray-700">{feature}</span>
                        </li>
                      ))}
                    </ul>

                    <div className="text-center">
                      {isSelected ? (
                        <div className="inline-flex items-center text-indigo-600 font-medium">
                          <svg className="w-5 h-5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                          </svg>
                          Dipilih
                        </div>
                      ) : (
                        <span className="text-gray-500 text-sm">Klik untuk memilih</span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex space-x-4">
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 inline-flex justify-center items-center px-6 py-3 border border-transparent rounded-lg shadow-sm text-base font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {submitting ? (
                <>
                  <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
                  Memproses...
                </>
              ) : (
                <>
                  <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                  {isSubscriptionExpired() && 
                   selectedPackage === subscription.package && 
                   billingCycle === subscription.billing_cycle ? 
                   'Perpanjang Paket' : 
                   'Konfirmasi Perubahan'}
                </>
              )}
            </button>
            <Link
              to={`/subscription/${teamId}/detail`}
              className="flex-1 inline-flex justify-center items-center px-6 py-3 border border-gray-300 rounded-lg shadow-sm text-base font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
            >
              Batal
            </Link>
          </div>
        </form>
      </div>
    </DashboardLayout>
  );
};

export default SubscriptionUpgradePage;