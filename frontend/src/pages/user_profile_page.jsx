import { useState, useEffect } from 'react';
import { authAPI } from '../services/api';
import 'sweetalert2/dist/sweetalert2.min.css';
import DashboardLayout from '../components/DashboardLayout';
import Swal from 'sweetalert2'

const UserProfile = () => {
  const [activeTab, setActiveTab] = useState('profile');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });
  
  const [profileData, setProfileData] = useState({
    username: '',
    email: '',
    is_staff: false,
    is_active: true
  });

  const [passwordData, setPasswordData] = useState({
    old_password: '',
    new_password: '',
    confirm_password: ''
  });
  const [passwordErrors, setPasswordErrors] = useState({});

  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    try {
      const response = await authAPI.getProfile();
      setProfileData(response.data); 
      localStorage.setItem('username', response.data.username);
    } catch (error) {
      console.error('Error fetching profile:', error);
      setMessage({ type: 'error', text: 'Gagal memuat data profil' });
    }
  };

  const handlePasswordChange = (e) => {
    setPasswordData({
      ...passwordData,
      [e.target.name]: e.target.value
    });
    if (passwordErrors[e.target.name]) {
      setPasswordErrors({
        ...passwordErrors,
        [e.target.name]: ''
      });
    }
  };

  const validatePasswordForm = () => {
    const errors = {};

    if (!passwordData.old_password) {
      errors.old_password = 'Password lama wajib diisi';
    }

    if (!passwordData.new_password) {
      errors.new_password = 'Password baru wajib diisi';
    } else if (passwordData.new_password.length < 8) {
      errors.new_password = 'Password minimal 8 karakter';
    }

    if (!passwordData.confirm_password) {
      errors.confirm_password = 'Konfirmasi password wajib diisi';
    } else if (passwordData.new_password !== passwordData.confirm_password) {
      errors.confirm_password = 'Password tidak cocok';
    }

    setPasswordErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    
    if (!validatePasswordForm()) {
      return;
    }

    setLoading(true);
    setMessage({ type: '', text: '' });

    try {
      await authAPI.changePassword({
        old_password: passwordData.old_password,
        new_password: passwordData.new_password
      });

      Swal.fire({
        icon: 'success',
        title: 'Berhasil',
        confirmButtonText: 'OK',
        customClass: {
          confirmButton: 'swal-success-btn',
        },
      });
      setPasswordData({
        old_password: '',
        new_password: '',
        confirm_password: ''
      });
    } catch (error) {
      if (error.response?.data?.old_password) {
        setPasswordErrors({ old_password: 'Password lama salah' });
        Swal.fire({
          icon: 'error',
          title: 'Gagal!',
          text: 'Password lama salah',
          confirmButtonText: 'OK',
          customClass: {
            confirmButton: 'swal-error-btn',
          },
        });
      } else {
        Swal.fire({
          icon: 'error',
          title: 'Gagal!',
          text: error.response?.data?.detail || 'Gagal mengubah password.',
          confirmButtonText: 'OK',
          customClass: {
            confirmButton: 'swal-error-btn',
          },
        });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <DashboardLayout>
    <div className="min-h-screen bg-gray-50">
      {/* Banner Header with Profile Picture */}
      <div className="relative bg-gradient-to-r from-indigo-400 to-sky-400 h-40">
        <div className="absolute -bottom-16 left-1/2 transform -translate-x-1/2">
          {profileData.profile_image ? (
            <img
              src={profileData.profile_image}
              alt={profileData.username}
              className="w-32 h-32 rounded-full object-cover border-4 border-white shadow-lg"
            />
          ) : (
            <div className="w-32 h-32 rounded-full bg-indigo-600 flex items-center justify-center text-white text-4xl font-bold border-4 border-white shadow-lg">
              {profileData.username.charAt(0).toUpperCase()}
            </div>
          )}
        </div>
      </div>

      {/* Profile Info Section */}
      <div className="pt-20 pb-8 text-center bg-white shadow-sm">
        <h2 className="text-2xl font-bold text-gray-900">{profileData.username}</h2>
        <p className="text-gray-600 mt-1">{profileData.email}</p>
        <div className="flex gap-2 justify-center mt-3">
          {profileData.is_active && (
            <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-green-100 text-green-800">
              Aktif
            </span>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="max-w-6xl mx-auto px-4 mt-6">
        <div className="bg-white shadow-sm rounded-lg overflow-hidden">
          <div className="border-b border-gray-200">
            <nav className="flex">
              <button
                onClick={() => setActiveTab('profile')}
                className={`flex-1 px-6 py-4 text-sm font-medium border-b-2 transition-colors ${
                  activeTab === 'profile'
                    ? 'border-indigo-500 text-indigo-600 bg-indigo-50'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                }`}
              >
                Informasi Profil
              </button>
              <button
                onClick={() => setActiveTab('password')}
                className={`flex-1 px-6 py-4 text-sm font-medium border-b-2 transition-colors ${
                  activeTab === 'password'
                    ? 'border-indigo-500 text-indigo-600 bg-indigo-50'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                }`}
              >
                Ubah Password
              </button>
            </nav>
          </div>

          <div className="p-8">
            {/* Profile Tab */}
            {activeTab === 'profile' && (
              <div className="max-w-2xl mx-auto">
                <div className="space-y-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Username
                    </label>
                    <div className="w-full px-4 py-3 border border-gray-300 rounded-lg bg-gray-50 text-gray-900">
                      {profileData.username}
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Email
                    </label>
                    <div className="w-full px-4 py-3 border border-gray-300 rounded-lg bg-gray-50 text-gray-900">
                      {profileData.email}
                    </div>
                  </div>

                  <div className="pt-4">
                    <button
                      type="button"
                      onClick={() => window.location.href = '/profile/edit'}
                      className="w-full sm:w-auto px-6 py-3 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors font-medium"
                    >
                      Edit Profil
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Change Password Tab - 2 Columns */}
            {activeTab === 'password' && (
              <div className="max-w-5xl mx-auto">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  {/* Left Column */}
                  <div className="space-y-5">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Username
                      </label>
                      <input
                        type="text"
                        value={profileData.username}
                        disabled
                        className="w-full px-4 py-3 border border-gray-300 rounded-lg bg-gray-100 text-gray-700"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Email
                      </label>
                      <input
                        type="email"
                        value={profileData.email}
                        disabled
                        className="w-full px-4 py-3 border border-gray-300 rounded-lg bg-gray-100 text-gray-700"
                      />
                    </div>
                  </div>

                  {/* Right Column */}
                  <div className="space-y-5">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Password Lama
                      </label>
                      <input
                        type="password"
                        name="old_password"
                        value={passwordData.old_password}
                        onChange={handlePasswordChange}
                        className={`w-full px-4 py-3 border ${
                          passwordErrors.old_password ? 'border-red-300' : 'border-gray-300'
                        } rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent`}
                        placeholder="Masukkan password lama"
                      />
                      {passwordErrors.old_password && (
                        <p className="mt-1 text-sm text-red-600">{passwordErrors.old_password}</p>
                      )}
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Password Baru
                      </label>
                      <input
                        type="password"
                        name="new_password"
                        value={passwordData.new_password}
                        onChange={handlePasswordChange}
                        className={`w-full px-4 py-3 border ${
                          passwordErrors.new_password ? 'border-red-300' : 'border-gray-300'
                        } rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent`}
                        placeholder="Minimal 8 karakter"
                      />
                      {passwordErrors.new_password && (
                        <p className="mt-1 text-sm text-red-600">{passwordErrors.new_password}</p>
                      )}
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Konfirmasi Password Baru
                      </label>
                      <input
                        type="password"
                        name="confirm_password"
                        value={passwordData.confirm_password}
                        onChange={handlePasswordChange}
                        className={`w-full px-4 py-3 border ${
                          passwordErrors.confirm_password ? 'border-red-300' : 'border-gray-300'
                        } rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent`}
                        placeholder="Masukkan ulang password baru"
                      />
                      {passwordErrors.confirm_password && (
                        <p className="mt-1 text-sm text-red-600">{passwordErrors.confirm_password}</p>
                      )}
                    </div>
                  </div>
                </div>

                <div className="mt-8 flex justify-center">
                  <button
                    onClick={handleChangePassword}
                    disabled={loading}
                    className="px-8 py-3 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors disabled:opacity-50 font-medium"
                  >
                    {loading ? 'Memproses...' : 'Ubah Password'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
    </DashboardLayout>
  );
};

export default UserProfile;