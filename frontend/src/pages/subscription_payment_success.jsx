import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import DashboardLayout from '../components/DashboardLayout';
import { subscriptionAPI } from '../services/api';

const PaymentSuccessPage = () => {
  const { teamId } = useParams();
  const [subscription, setSubscription] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchSubscription();
  }, [teamId]);

  const fetchSubscription = async () => {
    try {
      setLoading(true);
      
      // Tunggu 3 detik untuk webhook update subscription
      await new Promise(resolve => setTimeout(resolve, 3000));
      
      const response = await subscriptionAPI.getSubscriptionDetail(teamId);
      setSubscription(response.data);
      setError(null);
    } catch (err) {
      console.error('Error fetching subscription:', err);
      setError(err.response?.data?.message || 'Gagal memuat data subscription');
      
      // Jika error 403 (bukan owner), tetap tampilkan success message
      if (err.response?.status === 403) {
        setError('Hanya owner tim yang dapat melihat detail subscription');
      }
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return '-';
    return new Date(dateString).toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
  };

  return (
    <DashboardLayout>
      <div className="flex justify-center items-center min-h-[80vh]">
        <div className="max-w-2xl w-full bg-white shadow-sm rounded-lg overflow-hidden">
          {/* Success Icon */}
          <div className="p-6 text-center bg-green-50">
            <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-full bg-green-100 mb-4">
              <svg className="h-10 w-10 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h1 className="text-2xl font-bold text-gray-900 mb-2">Pembayaran Berhasil!</h1>
            <p className="text-gray-600">
              Terima kasih! Pembayaran Anda telah berhasil diproses.
            </p>
          </div>
            {/* Action Buttons */}
            <div className="mt-6 flex flex-col sm:flex-row gap-3">
              <Link
                to="/subscription"
                className="flex-1 inline-flex justify-center items-center px-4 py-2 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
              >
                Subscription tim
              </Link>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default PaymentSuccessPage;