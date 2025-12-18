import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import DashboardLayout from '../components/DashboardLayout';
import { surveyAPI } from '../services/api';
import Swal from 'sweetalert2'; //import library sweetalert2 untuk alert popup

const CreateSurveyPage = () => {
  const navigate = useNavigate(); //redirect ke halaman lain
  const [loading, setLoading] = useState(false); //state untuk status loading
  const [error, setError] = useState(null); //state untuk menampung pesan eror
  
  const selectedTeamId = localStorage.getItem('selected_team_id');//mengambil id tim yang dipilih dari localstorage
  const selectedTeamName = localStorage.getItem('selected_team_name'); //mengambil nama tim
  const selectedTeamRole = localStorage.getItem('selected_team_role'); //mengambil role user di tim

  const [formData, setFormData] = useState({ //untuk data form pembuatan survey
    title: '',
    description: '',
    status: 'draft', //default nya draft
    distribution_type: 'private', //default nya private
    start_date: '',
    end_date: '',
  });

  // Redirect jika bukan manager atau belum pilih tim
  if (!selectedTeamId || selectedTeamRole !== 'manager') {
    navigate('/surveys');
    return null;
  }

  const handleChange = (e) => { //fungsi untuk perubahan input form
    const { name, value } = e.target; //ambil name dan value dari input yang berubah
    setFormData(prev => ({ //update state formData
      ...prev,
      [name]: value //ubah field yang di input
    }));
  };

  const handleSubmit = async (e) => { //fungsi submit form (async karena panggil API)
    e.preventDefault(); //cegah reload halaman
    setLoading(true); //set loading
    setError(null); //reset eror sebelummnya

    try {
      // Prepare data
      const submitData = {
        ...formData, //ambil semua data form
        team: parseInt(selectedTeamId), //tambahkan id tim
        start_date: formData.start_date || null, //jika kosong jadikan null
        end_date: formData.end_date || null,
      };
      console.log('Data yang dikirim:', submitData);

      const response = await surveyAPI.create(submitData); //kirim data ke api
      const createdSurvey = response.data;
      //pop up
      await Swal.fire({
        title: 'Berhasil!',
        text: 'Survey berhasil dibuat!',
        icon: 'success',
        confirmButtonText: 'OK',
        customClass: {
          confirmButton: 'swal-success-btn',
        },
      });
      
      // Redirect ke survey list
      navigate(`/surveys/${createdSurvey.id}`);
    } catch (err) {
      //pop up gagal
      await Swal.fire({
        title: 'Gagal!',
        text: err.response?.data?.detail || 'Gagal membuat survey. Silakan coba lagi.',
        icon: 'error',
        confirmButtonText: 'Tutup',
        customClass: {
          confirmButton: 'swal-error-btn',
        },
      });
      console.error('Error creating survey:', err);
    } finally {
      setLoading(false);//hentikan proses loading
    }
  };

  return (
    <DashboardLayout>
      <div className="max-w-4xl mx-auto">
        <Link
          to="/surveys/list"
          className="inline-flex items-center text-gray-600 hover:text-gray-900 mb-3"
        >
          <svg className="w-5 h-5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          Kembali ke Daftar Survey
        </Link>
        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Buat Survey Baru</h1>
              <p className="mt-1 text-sm text-gray-600">
                Tim: <span className="font-semibold">{selectedTeamName}</span>
              </p>
            </div>
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="bg-white rounded-lg shadow-sm">
          <div className="p-6 space-y-6">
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

            {/* Title */}
            <div>
              <label htmlFor="title" className="block text-sm font-medium text-gray-700 mb-2">
                Judul Survey <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                id="title"
                name="title"
                value={formData.title}
                onChange={handleChange}
                required
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                placeholder="Masukkan judul survey"
              />
            </div>

            {/* Description */}
            <div>
              <label htmlFor="description" className="block text-sm font-medium text-gray-700 mb-2">
                Deskripsi
              </label>
              <textarea
                id="description"
                name="description"
                value={formData.description}
                onChange={handleChange}
                rows={4}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                placeholder="Masukkan deskripsi survey (opsional)"
              />
            </div>

            {/* Status & Distribution Type */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Status */}
              <div>
                <label htmlFor="status" className="block text-sm font-medium text-gray-700 mb-2">
                  Status <span className="text-red-500">*</span>
                </label>
                <select
                  id="status"
                  name="status"
                  value={formData.status}
                  onChange={handleChange}
                  required
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                >
                  <option value="draft">Draft</option>
                  <option value="active">Aktif</option>
                  <option value="closed">Ditutup</option>
                </select>
              </div>

              {/* Distribution Type */}
              <div>
                <label htmlFor="distribution_type" className="block text-sm font-medium text-gray-700 mb-2">
                  Tipe Distribusi <span className="text-red-500">*</span>
                </label>
                <select
                  id="distribution_type"
                  name="distribution_type"
                  value={formData.distribution_type}
                  onChange={handleChange}
                  required
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                >
                  <option value="private">Private</option>
                  <option value="public">Public</option>
                </select>
              </div>
            </div>

            {/* Start Date & End Date */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Start Date */}
              <div>
                <label htmlFor="start_date" className="block text-sm font-medium text-gray-700 mb-2">
                  Tanggal Mulai
                </label>
                <input
                  type="datetime-local"
                  id="start_date"
                  name="start_date"
                  value={formData.start_date}
                  onChange={handleChange}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                />
              </div>

              {/* End Date */}
              <div>
                <label htmlFor="end_date" className="block text-sm font-medium text-gray-700 mb-2">
                  Tanggal Selesai
                </label>
                <input
                  type="datetime-local"
                  id="end_date"
                  name="end_date"
                  value={formData.end_date}
                  onChange={handleChange}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                />
              </div>
            </div>

            {/* Info Box */}
            <div className="bg-blue-50 border-l-4 border-blue-400 p-4 rounded">
              <div className="flex">
                <svg className="h-5 w-5 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <div className="ml-3">
                  <p className="text-sm text-blue-700">
                    Survey akan disimpan sebagai <strong>{formData.status}</strong>. Anda dapat menambahkan pertanyaan setelah survey dibuat.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="px-6 py-4 bg-gray-50 border-t border-gray-200 rounded-b-lg flex items-center justify-end space-x-3">
            <button
              type="button"
              onClick={() => navigate('/surveys/list')}
              className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-6 py-2 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:bg-gray-400 disabled:cursor-not-allowed"
            >
              {loading ? (
                <span className="flex items-center">
                  <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Membuat...
                </span>
              ) : (
                'Buat Survey'
              )}
            </button>
          </div>
        </form>
      </div>
    </DashboardLayout>
  );
};

export default CreateSurveyPage;