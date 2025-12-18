import { useNavigate } from 'react-router-dom';
import DashboardLayout from '../components/DashboardLayout';

const ForbiddenPage = () => {
  const navigate = useNavigate();

  return (
    <DashboardLayout>
      <div className="min-h-screen flex items-center justify-center px-4">
        <div className="max-w-md w-full text-center">
          <div className="mb-8">
            <svg className="mx-auto h-24 w-24 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          
          <h1 className="text-4xl font-bold text-gray-900 mb-4">403</h1>
          <h2 className="text-2xl font-semibold text-gray-800 mb-4">
            Hak akses tidak di miliki
          </h2>
          <p className="text-gray-600 mb-8">
            Maaf, Anda tidak memiliki izin untuk mengakses halaman ini. Silakan hubungi owner tim Anda jika Anda merasa ini adalah kesalahan.
          </p>

          <div className="space-y-3">
            <button
              onClick={() => navigate('/dashboard')}
              className="w-full px-6 py-3 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
            >
              Kembali ke Dashboard
            </button>
            <button
              onClick={() => navigate(-1)}
              className="w-full px-6 py-3 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors"
            >
              Kembali ke Halaman Sebelumnya
            </button>
          </div>

          <div className="mt-8 p-4 bg-blue-50 rounded-lg">
            <p className="text-sm text-blue-800">
              <strong>Info:</strong> Anda saat ini tidak memiliki akses ke fitur ini. Hubungi owner atau buat tim anda sendiri
            </p>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default ForbiddenPage;