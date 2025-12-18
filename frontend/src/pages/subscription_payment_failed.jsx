import { useParams, Link } from 'react-router-dom';
import DashboardLayout from '../components/DashboardLayout';

const PaymentFailedPage = () => {
  const { teamId } = useParams();

  return (
    <DashboardLayout>
      <div className="flex justify-center items-center min-h-[80vh]">
        <div className="max-w-2xl w-full bg-white shadow-sm rounded-lg overflow-hidden">
          {/* Failed Icon */}
          <div className="p-6 text-center bg-red-50">
            <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-full bg-red-100 mb-4">
              <svg className="h-10 w-10 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </div>
            <h1 className="text-2xl font-bold text-gray-900 mb-2">Pembayaran Gagal</h1>
            <p className="text-gray-600">
              Maaf, pembayaran Anda tidak dapat diproses.
            </p>
          </div>

          {/* Content */}
          <div className="p-6">
            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row gap-3">
              <Link
                to="/subscription"
                className="flex-1 inline-flex justify-center items-center px-4 py-2 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
              >
                <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                </svg>
                Kembali ke Subscription
              </Link>
            </div>

            {/* Support Info */}
            <div className="mt-6 pt-6 border-t border-gray-200 text-center">
              <p className="text-sm text-gray-600 mb-2">
                Butuh bantuan? Hubungi tim support kami
              </p>
              <div className="flex justify-center gap-4 text-xs text-gray-500">
                <span>📧 support@example.com</span>
                <span>📱 +62 812-3456-7890</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default PaymentFailedPage;