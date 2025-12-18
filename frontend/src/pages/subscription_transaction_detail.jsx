import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import DashboardLayout from '../components/DashboardLayout';
import { subscriptionAPI } from '../services/api';
import Swal from 'sweetalert2';

const TransactionDetailPage = () => {
  const { teamId, transactionId } = useParams();
  const navigate = useNavigate();
  const [transaction, setTransaction] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchTransactionDetail();
  }, [teamId, transactionId]);

  const fetchTransactionDetail = async () => {
    try {
      setLoading(true);
      const response = await subscriptionAPI.getTransactionDetail(teamId, transactionId);
      setTransaction(response.data);
      setError(null);
    } catch (err) {
      if (err.response?.status === 403) {
        Swal.fire({
          icon: 'error',
          title: 'Akses Ditolak',
          text: 'Hanya owner tim yang dapat melihat detail transaksi',
          confirmButtonText: 'Kembali',
          customClass: {
            confirmButton: 'swal-error-btn'
          }
        }).then(() => {
          navigate('/subscription');
        });
      } else {
        setError('Gagal mengambil detail transaksi');
      }
      console.error('Error fetching transaction detail:', err);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return '-';
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return '-';
    
    return date.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  };

  const formatPrice = (price) => {
    if (!price || price === 0) return 'Gratis';
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0
    }).format(price);
  };

  const getStatusBadge = (status) => {
    const statusConfig = {
      pending: {
        label: 'Pending',
        color: 'bg-yellow-100 text-yellow-800 border-yellow-200',
        icon: '⏳'
      },
      completed: {
        label: 'Selesai',
        color: 'bg-green-100 text-green-800 border-green-200',
        icon: '✅'
      },
      failed: {
        label: 'Gagal',
        color: 'bg-red-100 text-red-800 border-red-200',
        icon: '❌'
      },
      expired: {
        label: 'Kadaluarsa',
        color: 'bg-gray-100 text-gray-800 border-gray-200',
        icon: '⏰'
      }
    };

    const config = statusConfig[status] || statusConfig.pending;
    
    return (
      <span className={`inline-flex items-center px-4 py-2 rounded-lg text-base font-medium border-2 ${config.color}`}>
        <span className="mr-2 text-xl">{config.icon}</span>
        {config.label}
      </span>
    );
  };

  const getTransactionTypeInfo = (type) => {
    const typeConfig = {
      payment: { 
        label: 'Pembayaran', 
        color: 'bg-blue-50 text-blue-800 border-blue-200',
        icon: '💳'
      },
      upgrade: { 
        label: 'Upgrade', 
        color: 'bg-purple-50 text-purple-800 border-purple-200',
        icon: '⬆️'
      },
      downgrade: { 
        label: 'Downgrade', 
        color: 'bg-orange-50 text-orange-800 border-orange-200',
        icon: '⬇️'
      },
      renewal: { 
        label: 'Perpanjangan', 
        color: 'bg-green-50 text-green-800 border-green-200',
        icon: '🔄'
      },
      billing_cycle_change: { 
        label: 'Ubah Billing', 
        color: 'bg-indigo-50 text-indigo-800 border-indigo-200',
        icon: '📅'
      },
      cancellation: { 
        label: 'Pembatalan', 
        color: 'bg-red-50 text-red-800 border-red-200',
        icon: '🚫'
      },
      activation: { 
        label: 'Aktivasi', 
        color: 'bg-teal-50 text-teal-800 border-teal-200',
        icon: '✨'
      }
    };

    return typeConfig[type] || { 
      label: type, 
      color: 'bg-gray-50 text-gray-800 border-gray-200',
      icon: '📋'
    };
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">Memuat detail transaksi...</p>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  if (!transaction) {
    return (
      <DashboardLayout>
        <div className="text-center py-12">
          <p className="text-gray-600">Data tidak ditemukan</p>
        </div>
      </DashboardLayout>
    );
  }

  const typeInfo = getTransactionTypeInfo(transaction.transaction_type);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div>
          <Link
            to={`/subscription/${teamId}/transactions`}
            className="inline-flex items-center text-gray-600 hover:text-gray-900 mb-4"
          >
            <svg className="w-5 h-5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Kembali ke Riwayat Transaksi
          </Link>

          <div>
            <h1 className="text-2xl font-bold text-gray-900">Detail Transaksi</h1>
            <p className="mt-1 text-sm text-gray-600">{transaction.team_name}</p>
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

        {/* Status & Type Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white shadow-sm rounded-lg p-6">
            <h3 className="text-sm font-medium text-gray-500 mb-2">Status Transaksi</h3>
            <div className="flex items-center justify-center py-4">
              {getStatusBadge(transaction.status)}
            </div>
          </div>

          <div className="bg-white shadow-sm rounded-lg p-6">
            <h3 className="text-sm font-medium text-gray-500 mb-2">Jenis Transaksi</h3>
            <div className="flex items-center justify-center py-4">
              <span className={`inline-flex items-center px-4 py-2 rounded-lg text-base font-medium border-2 ${typeInfo.color}`}>
                <span className="mr-2 text-xl">{typeInfo.icon}</span>
                {typeInfo.label}
              </span>
            </div>
          </div>
        </div>

        {/* Transaction Details */}
        <div className="bg-white shadow-sm rounded-lg overflow-hidden">
          <div className="px-6 py-4 bg-gray-50 border-b border-gray-200">
            <h2 className="text-lg font-semibold text-gray-900">Informasi Transaksi</h2>
          </div>
          <div className="p-6">
            <dl className="grid grid-cols-1 gap-x-4 gap-y-6 sm:grid-cols-2">
                
              <div>
                <dt className="text-sm font-medium text-gray-500">Tanggal Dibuat</dt>
                <dd className="mt-1 text-sm text-gray-900">{formatDate(transaction.created_at)}</dd>
              </div>

              {transaction.completed_at && (
                <div>
                  <dt className="text-sm font-medium text-gray-500">Tanggal Selesai</dt>
                  <dd className="mt-1 text-sm text-gray-900">{formatDate(transaction.completed_at)}</dd>
                </div>
              )}

              <div>
                <dt className="text-sm font-medium text-gray-500">Jumlah</dt>
                <dd className="mt-1 text-lg font-bold text-gray-900">{formatPrice(transaction.amount)}</dd>
              </div>

              {transaction.previous_package && (
                <div>
                  <dt className="text-sm font-medium text-gray-500">Paket Sebelumnya</dt>
                  <dd className="mt-1 text-sm text-gray-900">
                    {transaction.previous_package_display}
                    {transaction.previous_billing_cycle && (
                      <span className="text-gray-500 ml-1">
                        ({transaction.previous_billing_cycle === 'monthly' ? 'Bulanan' : 'Tahunan'})
                      </span>
                    )}
                  </dd>
                </div>
              )}

              <div>
                <dt className="text-sm font-medium text-gray-500">Paket Baru</dt>
                <dd className="mt-1 text-sm text-gray-900">
                  {transaction.new_package_display}
                  {transaction.new_billing_cycle && (
                    <span className="text-gray-500 ml-1">
                      ({transaction.new_billing_cycle === 'monthly' ? 'Bulanan' : 'Tahunan'})
                    </span>
                  )}
                </dd>
              </div>

              {transaction.payment_method && (
                <div>
                  <dt className="text-sm font-medium text-gray-500">Metode Pembayaran</dt>
                  <dd className="mt-1 text-sm text-gray-900">{transaction.payment_method}</dd>
                </div>
              )}

              {transaction.invoice_id && (
                <div>
                  <dt className="text-sm font-medium text-gray-500">Invoice ID</dt>
                  <dd className="mt-1 text-sm text-gray-900 font-mono">{transaction.invoice_id}</dd>
                </div>
              )}

              {transaction.external_id && (
                <div className="sm:col-span-2">
                  <dt className="text-sm font-medium text-gray-500">External ID</dt>
                  <dd className="mt-1 text-sm text-gray-900 font-mono break-all">{transaction.external_id}</dd>
                </div>
              )}

              {transaction.description && (
                <div className="sm:col-span-2">
                  <dt className="text-sm font-medium text-gray-500">Deskripsi</dt>
                  <dd className="mt-1 text-sm text-gray-900">{transaction.description}</dd>
                </div>
              )}
            </dl>
          </div>
        </div>

        {/* Action Buttons */}
        {transaction.invoice_url && transaction.status === 'pending' && (
          <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4 rounded">
            <div className="flex items-center justify-between">
              <div className="flex items-center">
                <svg className="h-5 w-5 text-yellow-400 mr-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
                <div>
                  <p className="text-sm font-medium text-yellow-800">Transaksi menunggu pembayaran</p>
                  <p className="text-xs text-yellow-700 mt-1">Klik tombol di bawah untuk melakukan pembayaran</p>
                </div>
              </div>
              <a
                href={transaction.invoice_url}
                target="_blank"
                rel="noopener noreferrer"
                className="ml-4 inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
              >
                <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                </svg>
                Bayar Sekarang
              </a>
            </div>
          </div>
        )}

        {/* Metadata (jika ada) */}
        {transaction.metadata && Object.keys(transaction.metadata).length > 0 && (
          <div className="bg-white shadow-sm rounded-lg overflow-hidden">
            <div className="px-6 py-4 bg-gray-50 border-b border-gray-200">
              <h2 className="text-lg font-semibold text-gray-900">Metadata</h2>
            </div>
            <div className="p-6">
              <pre className="text-sm text-gray-700 bg-gray-50 p-4 rounded overflow-x-auto">
                {JSON.stringify(transaction.metadata, null, 2)}
              </pre>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default TransactionDetailPage;