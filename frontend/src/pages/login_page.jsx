import { useState } from 'react'; //hook untuk menyimpan state (form input, eror, loading)
import { Link, useNavigate } from 'react-router-dom'; //hook react untuk navigasi
import { authAPI } from '../services/api'; //object api

const LoginPage = () => {
  const navigate = useNavigate(); //untuk redirect ke halaman lain
  const [formData, setFormData] = useState({
    username: '', //menyimpan input username
    password: '' //menyimpan input pasword
  });
  const [error, setError] = useState(''); //state untuk menampilkan pesan eror login
  const [errorType, setErrorType] = useState(''); //state untuk eror username atau password
  const [loading, setLoading] = useState(false); //state untuk status loading

  //fungsi untuk menangani perubahan inout form
  const handleChange = (e) => {
    setFormData({
      ...formData, //copy state sebelumnya 
      [e.target.name]: e.target.value //diganti dengan inputan user
    });
    setError(''); //hapus pesan eror jika user ketik error
    setErrorType('');
  };

  //fungsi untuk pengiriman form
  const handleSubmit = async (e) => {
    e.preventDefault(); //cegah reload halaman
    setLoading(true); //aktifkan indikator loading
    setError(''); //kosongkan pesan eror lama
    setErrorType('');

    try {
      //kirim permintaan ke API
      const response = await authAPI.login({
        username: formData.username,
        password: formData.password
      });

      // Simpan token ke localStorage
      localStorage.setItem('access_token', response.data.access);
      localStorage.setItem('refresh_token', response.data.refresh);
      
      //Simpan username ke localStorage
      localStorage.setItem('username', formData.username);
      
      //log untuk memastikan data tersimpan dengan benar
      console.log('Login successful:', { //console.log perintah untuk menampilkan pesan di console browser
        username: formData.username, //mengambil username yang user masukan
        tokenSaved: !!localStorage.getItem('access_token'), //ambil token dari localstorage (!! untuk mengubah nilai menjadi boolean)
        usernameSaved: !!localStorage.getItem('username') //memastikan username tersimpan di localstorage
      });

      // Redirect ke dashboard
      navigate('/dashboard');
    } catch (err) { 
      // Debug: lihat struktur error lengkap
      console.log('Full Error Object:', err);
      console.log('Error Response:', err.response);
      console.log('Error Response Data:', err.response?.data);
      console.log('Error Type:', err.response?.data?.error_type);
      console.log('Detail:', err.response?.data?.detail);
      
      //cek apakah ada error type dari backend (prioritas pertama)
      if (err.response?.data?.error_type){
        setErrorType(err.response.data.error_type);
        setError(err.response.data.detail);
      //jika api mengirimkan pesan kesalahan spesifik
      } else if (err.response?.data?.detail) {
        setError(err.response.data.detail);
      //jika status 401 tapi tidak ada detail
      } else if (err.response?.status === 401) {
        setError('Username atau password salah');
      //jika ada response dari server tapi tidak ada detail
      } else if (err.response) {
        setError('Terjadi kesalahan saat login. Silakan coba lagi.');
      //jika tidak bisa connect ke server sama sekali
      } else {
        setError('Tidak dapat terhubung ke server. Periksa koneksi internet Anda.');
      }
    } finally {
      setLoading(false); //matikan indikator loading setelah proses selesai
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-4">
        {/* Header */}
        <div className="text-center">
          <div className="flex justify-center">
            <img
              src="/logo_project_insight.png"
              alt="Project Insight Logo"
              className="w-32 h-32 object-contain drop-shadow-lg -mb-2"
            />
          </div>
          <h2 className="text-3xl font-bold text-gray-900">
            Project Insight
          </h2>
          <p className="mt-1 text-sm text-gray-600">
            Masuk ke akun Anda untuk melanjutkan
          </p>
        </div>

        {/* Form Card */}
        <div className="bg-white rounded-2xl shadow-xl p-8">
          <form className="space-y-6" onSubmit={handleSubmit}>
            {/* Error Message */}
            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm flex items-start">
                <svg className="w-5 h-5 mr-2 flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                </svg>
                <div>
                  <p className="font-medium">{error}</p>
                  {errorType === 'username' && (
                    <p className="text-xs mt-1">Periksa kembali username Anda atau <Link to="/register" className="underline font-medium">daftar akun baru</Link></p>
                  )}
                  {errorType === 'password' && (
                    <p className="text-xs mt-1">Lupa password? <Link to="/forgot-password" className="underline font-medium">Reset password</Link></p>
                  )}
                </div>
              </div>
            )}

            {/* Username Field */}
            <div>
              <label htmlFor="username" className="block text-sm font-medium text-gray-700 mb-2">
                Username
              </label>
              <input
                id="username"
                name="username"
                type="text"
                required
                value={formData.username}
                onChange={handleChange}
                className={`appearance-none relative block w-full px-4 py-3 border rounded-lg placeholder-gray-400 text-gray-900 focus:outline-none focus:ring-2 focus:border-transparent transition duration-150 ${
                  errorType === 'username' 
                    ? 'border-red-300 focus:ring-red-500' 
                    : 'border-gray-300 focus:ring-indigo-500'
                }`}
                placeholder="Masukkan username"
              />
            </div>

            {/* Password Field */}
            <div>
              <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-2">
                Password
              </label>
              <input
                id="password"
                name="password"
                type="password"
                required
                value={formData.password}
                onChange={handleChange}
                className={`appearance-none relative block w-full px-4 py-3 border rounded-lg placeholder-gray-400 text-gray-900 focus:outline-none focus:ring-2 focus:border-transparent transition duration-150 ${
                  errorType === 'password' 
                    ? 'border-red-300 focus:ring-red-500' 
                    : 'border-gray-300 focus:ring-indigo-500'
                }`}
                placeholder="Masukkan password"
              />
            </div>

            {/* Forgot Password Link */}
            <div className="flex items-center justify-end">
              <Link 
                to="/forgot-password"
                className="text-sm font-medium text-indigo-600 hover:text-indigo-500 transition duration-150"
              >
                Lupa password?
              </Link>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full flex justify-center py-3 px-4 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed transition duration-150"
            >
              {loading ? (
                <div className="flex items-center">
                  <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Memproses...
                </div>
              ) : (
                'Masuk'
              )}
            </button>
          </form>

          {/* Register Link */}
          <div className="mt-6 text-center">
            <p className="text-sm text-gray-600">
              Belum punya akun?{' '}
              <Link 
                to="/register"
                className="font-medium text-indigo-600 hover:text-indigo-500 transition duration-150"
              >
                Daftar sekarang
              </Link>
            </p>
          </div>
        </div>

        {/* Footer */}
        <p className="text-center text-xs text-gray-500">
          © 2025 Project Insight. All rights reserved.
        </p>
      </div>
    </div>
  );
};

export default LoginPage;