import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import DashboardLayout from '../components/DashboardLayout';
import { subscriptionAPI } from '../services/api';
import Swal from 'sweetalert2';

const TransactionHistoryPage = () => {
  const { teamId } = useParams();
  const navigate = useNavigate();
  const [transactions, setTransactions] = useState([]);
  const [team, setTeam] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchTransactions();
  }, [teamId]);

  const fetchTransactions = async () => {
    try {
      setLoading(true);
      const response = await subscriptionAPI.getTransactionHistory(teamId);
      setTransactions(response.data);
      
      // Ambil team name dari transaksi pertama
      if (response.data.length > 0) {
        setTeam({ 
          id: teamId, 
          name_team: response.data[0].team_name 
        });
      }
      
      setError(null);
    } catch (err) {
      if (err.response?.status === 403) {
        Swal.fire({
          icon: 'error',
          title: 'Akses Ditolak',
          text: 'Hanya owner tim yang dapat melihat riwayat transaksi',
          confirmButtonText: 'Kembali',
          customClass: {
            confirmButton: 'swal-error-btn'
          }
        }).then(() => {
          navigate('/subscription');
        });
      } else {
        setError('Gagal mengambil riwayat transaksi');
      }
      console.error('Error fetching transactions:', err);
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
      minute: '2-digit'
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
        color: 'bg-yellow-100 text-yellow-800',
        icon: '⏳'
      },
      completed: {
        label: 'Selesai',
        color: 'bg-green-100 text-green-800',
        icon: '✅'
      },
      failed: {
        label: 'Gagal',
        color: 'bg-red-100 text-red-800',
        icon: '❌'
      },
      expired: {
        label: 'Kadaluarsa',
        color: 'bg-gray-100 text-gray-800',
        icon: '⏰'
      }
    };

    const config = statusConfig[status] || statusConfig.pending;
    
    return (
      <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${config.color}`}>
        <span className="mr-1">{config.icon}</span>
        {config.label}
      </span>
    );
  };

  const getTransactionTypeBadge = (type) => {
    const typeConfig = {
      payment: { label: 'Pembayaran', color: 'bg-blue-100 text-blue-800' },
      upgrade: { label: 'Upgrade', color: 'bg-purple-100 text-purple-800' },
      downgrade: { label: 'Downgrade', color: 'bg-orange-100 text-orange-800' },
      renewal: { label: 'Perpanjangan', color: 'bg-green-100 text-green-800' },
      billing_cycle_change: { label: 'Ubah Billing', color: 'bg-indigo-100 text-indigo-800' },
      cancellation: { label: 'Pembatalan', color: 'bg-red-100 text-red-800' },
      activation: { label: 'Aktivasi', color: 'bg-teal-100 text-teal-800' }
    };

    const config = typeConfig[type] || { label: type, color: 'bg-gray-100 text-gray-800' };
    
    return (
      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${config.color}`}>
        {config.label}
      </span>
    );
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">Memuat riwayat transaksi...</p>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div>
          <Link
            to={`/subscription/${teamId}/detail`}
            className="inline-flex items-center text-gray-600 hover:text-gray-900 mb-4"
          >
            <svg className="w-5 h-5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Kembali ke Detail Subscription
          </Link>

          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Riwayat Transaksi</h1>
              {team && (
                <p className="mt-1 text-sm text-gray-600">{team.name_team}</p>
              )}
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

        {/* Transactions List */}
        {transactions.length === 0 ? (
          <div className="bg-white shadow-sm rounded-lg p-12">
            <div className="text-center">
              <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              <h3 className="mt-2 text-sm font-medium text-gray-900">Belum ada transaksi</h3>
              <p className="mt-1 text-sm text-gray-500">Riwayat transaksi akan muncul di sini setelah Anda melakukan pembayaran atau perubahan paket.</p>
            </div>
          </div>
        ) : (
          <div className="bg-white shadow-sm rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Tanggal
                    </th>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Jenis
                    </th>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Deskripsi
                    </th>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Jumlah
                    </th>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Status
                    </th>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Aksi
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {transactions.map((transaction) => (
                    <tr key={transaction.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-900">
                          {formatDate(transaction.created_at)}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {getTransactionTypeBadge(transaction.transaction_type)}
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-sm text-gray-900">
                          {transaction.description || '-'}
                        </div>
                        {transaction.previous_package && transaction.new_package && (
                          <div className="text-xs text-gray-500 mt-1">
                            {transaction.previous_package_display} → {transaction.new_package_display}
                          </div>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm font-medium text-gray-900">
                          {formatPrice(transaction.amount)}
                        </div>
                        {transaction.new_billing_cycle && (
                          <div className="text-xs text-gray-500">
                            {transaction.new_billing_cycle === 'monthly' ? 'Bulanan' : 'Tahunan'}
                          </div>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {getStatusBadge(transaction.status)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm">
                        <div className="flex items-center space-x-2">
                          <Link
                            to={`/subscription/${teamId}/transactions/${transaction.id}`}
                            className="text-indigo-600 hover:text-indigo-900"
                          >
                            Detail
                          </Link>
                          {transaction.invoice_url && transaction.status === 'pending' && (
                            <>
                              <span className="text-gray-300">|</span>
                              <a
                                href={transaction.invoice_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-blue-600 hover:text-blue-900"
                              >
                                Bayar
                              </a>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default TransactionHistoryPage;