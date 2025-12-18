import { useState, useEffect } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import DashboardLayout from '../components/DashboardLayout';
import { webhookAPI, teamAPI } from '../services/api';
import Swal from 'sweetalert2';

const WebhookForm = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEdit = Boolean(id); //cek apakah sedang mode edit atau create

  const [loading, setLoading] = useState(false);
  const [selectedTeam, setSelectedTeam] = useState(null);
  const [userRole, setUserRole] = useState(null);
  const [formData, setFormData] = useState({
    url: '',
    event: 'response.new',
    secret: ''
  });
  const [errors, setErrors] = useState({});

  //daftar pilihan event webhook
  const eventChoices = [
    { value: 'response.new', label: 'Response Created - Ketika responden baru mengirim jawaban' },
    { value: 'survey.published', label: 'Survey Published - Ketika survey dipublikasikan' },
    { value: 'survey.closed', label: 'Survey Closed - Ketika survey ditutup' },
    { value: 'respondent.create', label: 'Respondent Created - Ketika responden baru ditambahkan' }
  ];

  useEffect(() => { //dijalankan pertama kali saat komponen mount
    checkTeamSelection(); //pastikan tim terlebih dahulu
    if (isEdit) { //jika edit mode
      fetchWebhook(); //ambil data webhook dari server
    } else { //jika mode create maka generate secret baru otomatis
      generateSecret();
    }
  }, [id]);

  const checkTeamSelection = async () => {
    //ambil data dari local
    const teamId = localStorage.getItem('selected_webhook_team_id');
    const teamRole = localStorage.getItem('selected_webhook_team_role');

    //jika user belum pilih tim atau role
    if (!teamId || !teamRole) {
      navigate('/webhooks');
      return;
    }

    // Cek permission untuk create/edit
    if (teamRole === 'owner') {
      Swal.fire({
        title: 'Akses Ditolak',
        text: 'Anda tidak memiliki izin untuk membuat/mengedit webhook',
        icon: 'error',
        confirmButtonText: 'OK'
      }).then(() => {
        navigate('/webhooks/list');
      });
      return;
    }

    setUserRole(teamRole); //simpan ke state

    try {
      const teamResponse = await teamAPI.getById(teamId); //ambil data tim
      setSelectedTeam(teamResponse.data); //simpan data tim
    } catch (error) {
      console.error('Error fetching team:', error);
    }
  };

  //ambil data webhook jika sedang melakukan pengeditan
  const fetchWebhook = async () => {
    try {
      setLoading(true);
      const response = await webhookAPI.getById(id);
      const webhook = response.data;
      
      //isi form dengan data webhook dari server
      setFormData({
        url: webhook.url,
        event: webhook.event,
        secret: webhook.secret
      });
    } catch (error) {
      console.error('Error fetching webhook:', error);
      Swal.fire({
        title: 'Error',
        text: 'Gagal memuat data webhook',
        icon: 'error'
      });
    } finally {
      setLoading(false);
    }
  };

  //buat secret acak untuk webhook
  const generateSecret = () => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let secret = '';
    for (let i = 0; i < 32; i++) { //looping buat generate 32 karakter
      secret += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setFormData(prev => ({ ...prev, secret })); //simpan secret ke state formData
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value })); //update field sesuai input
    //hapus pesan eror jika user mulai mengetik
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: '' }));
    }
  };

  //validasi input form sebelum submit
  const validateForm = () => {
    const newErrors = {};

    if (!formData.url.trim()) {
      newErrors.url = 'URL webhook wajib diisi';
    } else if (!/^https?:\/\/.+/.test(formData.url)) {
      newErrors.url = 'URL harus valid (http:// atau https://)';
    }

    if (!formData.event) {
      newErrors.event = 'Event wajib dipilih';
    }

    if (!formData.secret.trim()) {
      newErrors.secret = 'Secret key wajib diisi';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length >0 ? newErrors : null;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validationErrors = validateForm();

    if (validationErrors) { //jika form belum valid maka hentikan operasi
      const errorMessages = Object.values(validationErrors);
      const firstErrorMessage = errorMessages[0];
      await Swal.fire({
        title: 'Validasi Gagal',
        text: firstErrorMessage,
        icon: 'warning',
        confirmButtonText: 'OK'
      });
      return;
    }

    try {
      setLoading(true);
      const teamId = localStorage.getItem('selected_webhook_team_id'); //ambil id tim yang aktif

      const payload = { //menyiapkan payload untuk dikirim
        ...formData,
        team: parseInt(teamId)
      };

      if (isEdit) {
        await webhookAPI.update(id, payload);
        await Swal.fire({
          title: 'Berhasil!',
          text: 'Webhook berhasil diperbarui',
          icon: 'success',
          confirmButtonText: 'OK'
        });
      } else {
        await webhookAPI.create(payload);
        await Swal.fire({
          title: 'Berhasil!',
          text: 'Webhook berhasil dibuat',
          icon: 'success',
          confirmButtonText: 'OK'
        });
      }

      navigate('/webhooks/list');
    } catch (error) {
      console.error('Error saving webhook:', error);
      await Swal.fire({
        title: 'Gagal!',
        text: error.response?.data?.detail || `Gagal ${isEdit ? 'memperbarui' : 'membuat'} webhook`,
        icon: 'error',
        confirmButtonText: 'Tutup',
        customClass: { confirmButton: 'swal-error-btn' }
      });
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    navigate('/webhooks/list');
  };

  if (loading && isEdit) {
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

  return (
    <DashboardLayout>
      <div className="max-w-3xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-gray-900">
            {isEdit ? 'Edit Webhook' : 'Buat Webhook Baru'}
          </h1>
          <p className="mt-2 text-gray-600">
            {selectedTeam?.name_team && `Tim: ${selectedTeam.name_team}`}
          </p>
        </div>

        {/* Form */}
        <div className="bg-white rounded-lg shadow-sm p-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* URL */}
            <div>
              <label htmlFor="url" className="block text-sm font-medium text-gray-700 mb-2">
                Webhook URL <span className="text-red-500">*</span>
              </label>
              <input
                type="url"
                id="url"
                name="url"
                value={formData.url}
                onChange={handleChange}
                placeholder="https://example.com/webhook"
                className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent ${
                  errors.url ? 'border-red-500' : 'border-gray-300'
                }`}
              />
              <p className="mt-1 text-sm text-gray-500">
                URL endpoint yang akan menerima notifikasi webhook
              </p>
            </div>

            {/* Event */}
            <div>
              <label htmlFor="event" className="block text-sm font-medium text-gray-700 mb-2">
                Event Trigger <span className="text-red-500">*</span>
              </label>
              <select
                id="event"
                name="event"
                value={formData.event}
                onChange={handleChange}
                className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent ${
                  errors.event ? 'border-red-500' : 'border-gray-300'
                }`}
              >
                {eventChoices.map(choice => (
                  <option key={choice.value} value={choice.value}>
                    {choice.label}
                  </option>
                ))}
              </select>
              {errors.event && (
                <p className="mt-1 text-sm text-red-600">{errors.event}</p>
              )}
              <p className="mt-1 text-sm text-gray-500">
                Event yang akan memicu webhook ini
              </p>
            </div>

            {/* Secret Key */}
            <div>
              <label htmlFor="secret" className="block text-sm font-medium text-gray-700 mb-2">
                Secret Key <span className="text-red-500">*</span>
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  id="secret"
                  name="secret"
                  value={formData.secret}
                  onChange={handleChange}
                  placeholder="Secret key untuk verifikasi"
                  className={`flex-1 px-4 py-2 border rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent font-mono text-sm ${
                    errors.secret ? 'border-red-500' : 'border-gray-300'
                  }`}
                />
                <button
                  type="button"
                  onClick={generateSecret}
                  className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
                  title="Generate Secret"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                </button>
              </div>
              {errors.secret && (
                <p className="mt-1 text-sm text-red-600">{errors.secret}</p>
              )}
              <p className="mt-1 text-sm text-gray-500">
                Secret key untuk memverifikasi signature webhook (HMAC SHA-256)
              </p>
            </div>

            {/* Info Box */}
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <div className="flex">
                <svg className="w-5 h-5 text-blue-600 mr-3 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <div className="text-sm text-blue-800">
                  <p className="font-semibold mb-1">Informasi Webhook:</p>
                  <ul className="list-disc list-inside space-y-1">
                    <li>Webhook akan mengirim POST request ke URL yang Anda tentukan</li>
                    <li>Request akan menyertakan signature di header <code className="bg-blue-100 px-1 rounded">X-Insight-Signature</code></li>
                    <li>Gunakan secret key untuk memverifikasi authenticity dari webhook</li>
                    <li>Timeout untuk webhook adalah 5 detik</li>
                  </ul>
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center justify-end gap-3 pt-4">
              <button
                type="button"
                onClick={handleCancel}
                className="px-6 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={loading}
                className="px-6 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <span className="flex items-center">
                    <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Menyimpan...
                  </span>
                ) : (
                  isEdit ? 'Update Webhook' : 'Buat Webhook'
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default WebhookForm;