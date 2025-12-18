import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import DashboardLayout from '../components/DashboardLayout';
import { surveyAPI, questionAPI, optionAPI } from '../services/api';
import Swal from 'sweetalert2';

const AddQuestionPage = () => {
  const { surveyId } = useParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [fetchLoading, setFetchLoading] = useState(true);
  const [error, setError] = useState(null);
  const [survey, setSurvey] = useState(null);
  const [checkingOrder, setCheckingOrder] = useState(false);

  const selectedTeamRole = localStorage.getItem('selected_team_role');
  const selectedTeamId = localStorage.getItem('selected_team_id');

  const [formData, setFormData] = useState({
    question_text: '',
    question_type: 'short_text',
    order: 1,
    options: []
  });

  useEffect(() => {
    if (selectedTeamRole !== 'manager'){
        navigate(`/surveys/${surveyId}`);
    }
  }, [selectedTeamRole, surveyId, navigate]);

  useEffect(() => {
    if (selectedTeamRole === 'manager'){
        fetchSurveyDetail();
    }
  }, [surveyId]);

  const fetchSurveyDetail = async () => {
    try {
      setFetchLoading(true);
      const response = await surveyAPI.getById(surveyId);
      
      if (response.data.team !== parseInt(selectedTeamId)) {
        navigate('/surveys/list');
        return;
      }

      setSurvey(response.data);
      
      const existingOrders = response.data.questions?.map(q => q.order) || [];
      const maxOrder = existingOrders.length > 0 ? Math.max(...existingOrders) : 0;
      const nextOrder = maxOrder + 1;
      
      setFormData(prev => ({ ...prev, order: nextOrder }));
    } catch (err) {
      setError('Gagal mengambil data survey');
      console.error('Error fetching survey:', err);
    } finally {
      setFetchLoading(false);
    }
  };

  const checkOrderConflict = async (order) => {
    try {
      setCheckingOrder(true);
      const response = await questionAPI.checkOrder(surveyId, {
        order: parseInt(order)
      });
      return response.data;
    } catch (err) {
      console.error('Error checking order:', err);
      return { conflict: false };
    } finally {
      setCheckingOrder(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: name === 'order' ? parseInt(value) : value
    }));
  };

  const handleAddOption = () => {
    setFormData(prev => ({
      ...prev,
      options: [...prev.options, '']
    }));
  };

  const handleRemoveOption = (index) => {
    setFormData(prev => ({
      ...prev,
      options: prev.options.filter((_, i) => i !== index)
    }));
  };

  const handleOptionChange = (index, value) => {
    setFormData(prev => ({
      ...prev,
      options: prev.options.map((opt, i) => i === index ? value : opt)
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      // Validate
      if (!formData.question_text.trim()) {
        await Swal.fire({
          title: 'Oops!',
          text: 'Pertanyaan tidak boleh kosong.',
          icon: 'error',
          confirmButtonText: 'OK',
          customClass: { confirmButton: 'swal-error-btn' }
        });
        setLoading(false);
        return;
      }

      if ((formData.question_type === 'multiple_choice' || formData.question_type === 'checkbox') && 
          (formData.options.length === 0 || formData.options.some(opt => !opt.trim()))) {
        await Swal.fire({
          title: 'Oops!',
          text: 'Pilihan jawaban tidak boleh kosong.',
          icon: 'error',
          confirmButtonText: 'OK',
          customClass: { confirmButton: 'swal-error-btn' }
        });
        setLoading(false);
        return;
      }

      //Check order conflict
      const conflictCheck = await checkOrderConflict(formData.order);
      
      if (conflictCheck.conflict) {
        const confirmResult = await Swal.fire({
          title: '⚠️ Urutan Sudah Terpakai',
          html: `
            <div class="text-left">
              <p class="mb-2">${conflictCheck.message}</p>
              <div class="bg-yellow-50 border border-yellow-200 rounded-lg p-3 mt-3">
                <p class="text-sm text-gray-700">
                  <strong>Pertanyaan yang akan bergeser:</strong><br/>
                  <span class="text-yellow-800">"${conflictCheck.existing_question.question_text.substring(0, 60)}..."</span>
                </p>
                <p class="text-xs text-gray-600 mt-2">
                  Order ${conflictCheck.existing_question.order} → ${conflictCheck.existing_question.order + 1}
                </p>
              </div>
              <p class="text-sm text-gray-600 mt-3">
                Total <strong>${conflictCheck.affected_count} pertanyaan</strong> akan bergeser.
              </p>
            </div>
          `,
          icon: 'warning',
          showCancelButton: true,
          confirmButtonText: 'Ya, Lanjutkan',
          cancelButtonText: 'Batal',
          customClass: {
            confirmButton: 'bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded',
            cancelButton: 'bg-gray-300 hover:bg-gray-400 text-gray-700 px-4 py-2 rounded'
          }
        });

        if (!confirmResult.isConfirmed) {
          setLoading(false);
          return;
        }
      }

      // Prepare data
      const submitData = {
        survey: parseInt(surveyId),
        question_text: formData.question_text,
        question_type: formData.question_type,
        order: formData.order,
      };

      const response = await questionAPI.create(submitData);
      const questionId = response.data.id;
      
      if (
        (formData.question_type === 'multiple_choice' || formData.question_type === 'checkbox') &&
        formData.options.length > 0
      ){
        for (const optionText of formData.options){
            if (optionText.trim()){
                await optionAPI.create({
                    question: questionId,
                    option_text: optionText,
                });
            }
        }
      }

      await Swal.fire({
        title: 'Berhasil!',
        text: conflictCheck.conflict 
          ? `Pertanyaan berhasil ditambahkan. ${conflictCheck.affected_count} pertanyaan lain telah digeser.`
          : 'Pertanyaan berhasil ditambahkan.',
        icon: 'success',
        confirmButtonText: 'OK',
        customClass: { confirmButton: 'swal-success-btn' }
      });
      navigate(`/surveys/${surveyId}`)
    } catch (err) {
      console.error('Error adding question:', err);
      await Swal.fire({
        title: 'Gagal!',
        text: err.response?.data?.detail || 'Gagal menambahkan pertanyaan',
        icon: 'error',
        confirmButtonText: 'OK',
        customClass: { confirmButton: 'swal-error-btn' }
      });
    } finally {
      setLoading(false);
    }
  };

  if (fetchLoading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">Memuat data survey...</p>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="max-w-4xl mx-auto">
        <Link
          to={`/surveys/${surveyId}`}
          className="inline-flex items-center text-gray-600 hover:text-gray-900 mb-3"
        >
          <svg className="w-5 h-5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          Kembali ke Detail Survey
        </Link>

        <div className="mb-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Tambah Pertanyaan</h1>
              <p className="mt-1 text-sm text-gray-600">
                Survey: <span className="font-semibold">{survey?.title}</span>
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="bg-white rounded-lg shadow-sm">
          <div className="p-6 space-y-6">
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

            <div>
              <label htmlFor="question_text" className="block text-sm font-medium text-gray-700 mb-2">
                Teks Pertanyaan <span className="text-red-500">*</span>
              </label>
              <textarea
                id="question_text"
                name="question_text"
                value={formData.question_text}
                onChange={handleChange}
                rows={4}
                required
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                placeholder="Masukkan pertanyaan Anda"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label htmlFor="question_type" className="block text-sm font-medium text-gray-700 mb-2">
                  Tipe Pertanyaan <span className="text-red-500">*</span>
                </label>
                <select
                  id="question_type"
                  name="question_type"
                  value={formData.question_type}
                  onChange={handleChange}
                  required
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                >
                  <option value="short_text">Text Pendek</option>
                  <option value="long_text">Text Panjang</option>
                  <option value="multiple_choice">Pilihan Ganda</option>
                  <option value="checkbox">Checkbox</option>
                  <option value="rating">Rating</option>
                </select>
              </div>

              <div>
                <label htmlFor="order" className="block text-sm font-medium text-gray-700 mb-2">
                  Urutan <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type="number"
                    id="order"
                    name="order"
                    value={formData.order}
                    onChange={handleChange}
                    min="1"
                    required
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  />
                  {checkingOrder && (
                    <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
                      <div className="animate-spin h-4 w-4 border-2 border-indigo-600 border-t-transparent rounded-full"></div>
                    </div>
                  )}
                </div>
                <p className="mt-1 text-xs text-gray-500">
                  💡 Jika urutan sudah terpakai, pertanyaan lain akan bergeser otomatis
                </p>
              </div>
            </div>

            {(formData.question_type === 'multiple_choice' || formData.question_type === 'checkbox') && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-3">
                  Pilihan Jawaban <span className="text-red-500">*</span>
                </label>
                <div className="space-y-2 mb-3">
                  {formData.options.map((option, index) => (
                    <div key={index} className="flex gap-2">
                      <input
                        type="text"
                        value={option}
                        onChange={(e) => handleOptionChange(index, e.target.value)}
                        placeholder={`Pilihan ${index + 1}`}
                        className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveOption(index)}
                        className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={handleAddOption}
                  className="inline-flex items-center px-3 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
                >
                  <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                  Tambah Pilihan
                </button>
              </div>
            )}
          </div>

          <div className="px-6 py-4 bg-gray-50 border-t border-gray-200 rounded-b-lg flex items-center justify-end space-x-3">
            <button
              type="button"
              onClick={() => navigate(`/surveys/${surveyId}`)}
              className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={loading || checkingOrder}
              className="px-6 py-2 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:bg-gray-400 disabled:cursor-not-allowed"
            >
              {loading ? (
                <span className="flex items-center">
                  <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Menambahkan...
                </span>
              ) : (
                'Tambah Pertanyaan'
              )}
            </button>
          </div>
        </form>
      </div>
    </DashboardLayout>
  );
};

export default AddQuestionPage;