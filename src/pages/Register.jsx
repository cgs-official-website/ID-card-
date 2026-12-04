import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { Upload, CheckCircle2, Crop, ExternalLink } from 'lucide-react';
import ImageCropModal from '../components/ImageCropModal';
import NotifyModal from '../components/NotifyModal';

const CLOUD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
const UPLOAD_PRESET = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET;

const Register = () => {
  const { register, handleSubmit, setFocus, formState: { errors } } = useForm({
    defaultValues: {
      employeeType: 'Full-time',
    },
  });
  const fileInputRef = useRef(null);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [registeredId, setRegisteredId] = useState('');
  const [previewImage, setPreviewImage] = useState(null);
  const [rawImageSrc, setRawImageSrc] = useState(null);
  const [croppedBlob, setCroppedBlob] = useState(null);
  const [showCropModal, setShowCropModal] = useState(false);
  const [notify, setNotify] = useState(null); // { type, title, message }

  const showNotify = (type, title, message) => setNotify({ type, title, message });

  const openFilePicker = () => {
    fileInputRef.current?.click();
  };

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) {
      const reader = new FileReader();
      reader.onload = (ev) => {
        setRawImageSrc(ev.target.result);
        setShowCropModal(true);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleCropComplete = (blob, dataUrl) => {
    setCroppedBlob(blob);
    setPreviewImage(dataUrl);
    setShowCropModal(false);
  };

  const handleRemovePhoto = () => {
    setCroppedBlob(null);
    setPreviewImage(null);
    setRawImageSrc(null);
  };

  const onInvalid = (fieldErrors) => {
    const firstErrorKey = Object.keys(fieldErrors)[0];
    if (firstErrorKey) {
      setFocus(firstErrorKey);
    }
  };

  const onSubmit = async (data) => {
    try {
      setLoading(true);
      const empId = data.employeeId.trim().toUpperCase();
      const docRef = doc(db, 'employees', empId);

      // Prevent overwriting existing employee/certificate records or hitting update permission errors
      const existingSnap = await getDoc(docRef);
      if (existingSnap.exists()) {
        showNotify('error', 'Employee ID Exists', `A record with Employee ID "${empId}" already exists. Please use a unique Employee ID.`);
        return;
      }

      let photoUrl = '';

      if (croppedBlob) {
        if (CLOUD_NAME && UPLOAD_PRESET) {
          try {
            const formData = new FormData();
            formData.append('file', croppedBlob, 'photo.png');
            formData.append('upload_preset', UPLOAD_PRESET);
            const response = await fetch(
              `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`,
              { method: 'POST', body: formData }
            );
            if (response.ok) {
              const cloudinaryData = await response.json();
              if (cloudinaryData.secure_url) {
                photoUrl = cloudinaryData.secure_url;
              }
            } else {
              console.warn("Cloudinary upload returned status:", response.status);
            }
          } catch (uploadErr) {
            console.warn("Cloudinary upload failed, falling back to data URL:", uploadErr);
          }
        }
        if (!photoUrl && previewImage) {
          photoUrl = previewImage;
        }
      } else if (previewImage) {
        photoUrl = previewImage;
      }

      const employeeData = {
        id: empId,
        name: data.name?.trim() || '',
        role: data.role?.trim() || '',
        department: data.department || '',
        email: data.email?.trim() || '',
        phoneNumber: data.phoneNumber?.trim() || '',
        emergencyContact: data.emergencyContact?.trim() || '',
        dateOfJoining: data.dateOfJoining || '',
        dateOfBirth: data.dateOfBirth || '',
        employeeType: data.employeeType || 'Full-time',
        bloodGroup: data.bloodGroup || '',
        currentAddress: data.currentAddress?.trim() || '',
        permanentAddress: data.permanentAddress?.trim() || data.currentAddress?.trim() || '',
        photoUrl,
        createdAt: serverTimestamp()
      };

      await setDoc(docRef, employeeData);
      setRegisteredId(empId);
      setSuccess(true);
    } catch (error) {
      console.error("Error adding employee:", error);
      showNotify('error', 'Registration Failed', error?.message || 'Error submitting registration. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-screen bg-transparent flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-[#111111]/80 backdrop-blur-md rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.3)] border border-[#222222]/50 p-12 text-center">
          <div className="w-20 h-20 bg-yellow-500/20 text-yellow-400 rounded-full flex items-center justify-center mx-auto mb-6 shadow-[0_0_15px_rgba(139,92,246,0.3)]">
            <CheckCircle2 className="w-10 h-10" />
          </div>
          <h2 className="text-2xl font-bold text-white mb-2">Registration Success!</h2>
          <p className="text-gray-400 mb-6">
            Employee <span className="text-yellow-400 font-bold">{registeredId}</span> has been successfully registered in the system.
          </p>
          <div className="space-y-3">
            {registeredId && (
              <Link
                to={`/employee/${encodeURIComponent(registeredId)}`}
                className="w-full py-3 bg-[#1A1A1A] hover:bg-[#252525] border border-[#222222] text-white font-bold rounded-xl transition-all flex items-center justify-center gap-2"
              >
                <ExternalLink className="w-4 h-4" />
                View ID Card
              </Link>
            )}
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full py-3 bg-gradient-to-r from-yellow-400 to-yellow-500 hover:from-yellow-300 hover:to-yellow-400 text-white font-bold rounded-xl transition-all shadow-lg shadow-yellow-500/20"
            >
              Register Another
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-transparent py-12 px-4">
      {notify && (
        <NotifyModal
          type={notify.type}
          title={notify.title}
          message={notify.message}
          onClose={() => setNotify(null)}
        />
      )}
      {showCropModal && rawImageSrc && (
        <ImageCropModal
          imageSrc={rawImageSrc}
          onCropComplete={handleCropComplete}
          onClose={() => setShowCropModal(false)}
        />
      )}

      <div className="max-w-3xl mx-auto">
        <div className="text-center mb-10">
          <div className="flex justify-center items-center gap-2 mb-4">
            <img src="/logo.png" alt="Logo" className="w-10 h-10 object-contain bg-white p-1.5 rounded-xl shadow-sm" />
            <h1 className="text-2xl font-bold text-white tracking-tight">ID Card Registration</h1>
          </div>
          <p className="text-gray-400 font-medium">Complete the form below to enroll in the system</p>
        </div>

        <div className="bg-[#111111]/80 backdrop-blur-md rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.3)] border border-[#222222]/50 overflow-hidden">
          <form onSubmit={handleSubmit(onSubmit, onInvalid)} noValidate className="p-8 md:p-12 space-y-10">

            {/* Photo Upload */}
            <div id="photo-upload-section" className="flex flex-col items-center">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleImageChange}
              />
              <div className="relative mb-4">
                {previewImage ? (
                  <div className="relative group">
                    <img
                      src={previewImage}
                      alt="Preview"
                      className="w-32 h-32 rounded-full object-cover border-4 border-yellow-500/40 shadow-lg shadow-yellow-500/20"
                    />
                    <button
                      type="button"
                      onClick={() => { setShowCropModal(true); }}
                      className="absolute inset-0 bg-black/50 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity text-white"
                    >
                      <Crop className="w-6 h-6" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={openFilePicker}
                    aria-label="Upload profile photo"
                    className="relative w-32 h-32 rounded-full border-2 border-dashed border-[#222222]/50 flex items-center justify-center bg-black/50 overflow-hidden group hover:border-yellow-500 transition-colors cursor-pointer"
                  >
                    <Upload className="w-8 h-8 text-gray-500 group-hover:text-yellow-400 transition-colors" />
                  </button>
                )}
              </div>
              <p className="text-sm font-bold text-gray-300">Profile Photo <span className="text-xs font-normal text-gray-500">(Optional)</span></p>
              {!previewImage ? (
                <button
                  type="button"
                  onClick={openFilePicker}
                  className="mt-2 text-xs text-yellow-400 cursor-pointer hover:text-yellow-300 transition-colors underline underline-offset-2"
                >
                  Click to upload & crop
                </button>
              ) : (
                <div className="mt-2 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={openFilePicker}
                    className="text-xs text-yellow-400 cursor-pointer hover:text-yellow-300 transition-colors underline underline-offset-2 flex items-center gap-1"
                  >
                    Change Photo
                  </button>
                  <span className="text-gray-600 text-xs">•</span>
                  <button
                    type="button"
                    onClick={handleRemovePhoto}
                    className="text-xs text-gray-400 cursor-pointer hover:text-red-400 transition-colors underline underline-offset-2"
                  >
                    Remove
                  </button>
                </div>
              )}
            </div>

            {/* Form Fields */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-400 uppercase tracking-wider ml-1">Full Name *</label>
                <input {...register('name', { required: 'Name is required' })} className="w-full rounded-xl border border-[#222222]/50 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-yellow-500/30 focus:border-yellow-500 transition-all text-white bg-black/50" placeholder="John Doe" />
                {errors.name && <p className="text-red-500 text-xs mt-1">{errors.name.message}</p>}
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-400 uppercase tracking-wider ml-1">Employee ID *</label>
                <input
                  {...register('employeeId', {
                    required: 'Employee ID is required',
                    validate: (val) => {
                      const trimmed = val.trim();
                      if (!trimmed) return 'Employee ID is required';
                      if (trimmed.includes('/')) return 'Employee ID cannot contain "/"';
                      return true;
                    }
                  })}
                  className="w-full rounded-xl border border-[#222222]/50 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-yellow-500/30 focus:border-yellow-500 transition-all text-white bg-black/50"
                  placeholder="CGS-001"
                />
                {errors.employeeId && <p className="text-red-500 text-xs mt-1">{errors.employeeId.message}</p>}
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-400 uppercase tracking-wider ml-1">Department *</label>
                <select {...register('department', { required: 'Department is required' })} className="w-full rounded-xl border border-[#222222]/50 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-yellow-500/30 focus:border-yellow-500 transition-all text-white bg-black/50">
                  <option value="">Select Department</option>
                  <option value="Management">Management</option>
                  <option value="Human Resources">Human Resources</option>
                  <option value="Development">Development & Designing</option>
                  <option value="Business Development">Business Development</option>
                  <option value="Process Associate">Associate</option>
                </select>
                {errors.department && <p className="text-red-500 text-xs mt-1">{errors.department.message}</p>}
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-400 uppercase tracking-wider ml-1">Job Role *</label>
                <input {...register('role', { required: 'Role is required' })} className="w-full rounded-xl border border-[#222222]/50 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-yellow-500/30 focus:border-yellow-500 transition-all text-white bg-black/50" placeholder="e.g. Senior Developer" />
                {errors.role && <p className="text-red-500 text-xs mt-1">{errors.role.message}</p>}
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-400 uppercase tracking-wider ml-1">Blood Group *</label>
                <select {...register('bloodGroup', { required: 'Required' })} className="w-full rounded-xl border border-[#222222]/50 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-yellow-500/30 focus:border-yellow-500 transition-all text-white bg-black/50">
                  <option value="">Select</option>
                  <option value="A+">A+</option>
                  <option value="A-">A-</option>
                  <option value="B+">B+</option>
                  <option value="B-">B-</option>
                  <option value="O+">O+</option>
                  <option value="O-">O-</option>
                  <option value="AB+">AB+</option>
                  <option value="AB-">AB-</option>
                </select>
                {errors.bloodGroup && <p className="text-red-500 text-xs mt-1">{errors.bloodGroup.message}</p>}
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-400 uppercase tracking-wider ml-1">Phone Number *</label>
                <input {...register('phoneNumber', { required: 'Required' })} className="w-full rounded-xl border border-[#222222]/50 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-yellow-500/30 focus:border-yellow-500 transition-all text-white bg-black/50" placeholder="+91 1234567890" />
                {errors.phoneNumber && <p className="text-red-500 text-xs mt-1">{errors.phoneNumber.message}</p>}
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-400 uppercase tracking-wider ml-1">Emergency Contact *</label>
                <input {...register('emergencyContact', { required: 'Required' })} className="w-full rounded-xl border border-[#222222]/50 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-yellow-500/30 focus:border-yellow-500 transition-all text-white bg-black/50" placeholder="+91 1234567890" />
                {errors.emergencyContact && <p className="text-red-500 text-xs mt-1">{errors.emergencyContact.message}</p>}
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-400 uppercase tracking-wider ml-1">Email Address *</label>
                <input
                  type="email"
                  {...register('email', {
                    required: 'Email is required',
                    pattern: {
                      value: /^\S+@\S+\.\S+$/,
                      message: 'Enter a valid email address',
                    },
                  })}
                  className="w-full rounded-xl border border-[#222222]/50 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-yellow-500/30 focus:border-yellow-500 transition-all text-white bg-black/50"
                  placeholder="john@company.com"
                />
                {errors.email && <p className="text-red-500 text-xs mt-1">{errors.email.message}</p>}
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-400 uppercase tracking-wider ml-1">Joining Date *</label>
                <input type="date" {...register('dateOfJoining', { required: 'Joining date is required' })} className="w-full rounded-xl border border-[#222222]/50 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-yellow-500/30 focus:border-yellow-500 transition-all text-white bg-black/50" />
                {errors.dateOfJoining && <p className="text-red-500 text-xs mt-1">{errors.dateOfJoining.message}</p>}
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-400 uppercase tracking-wider ml-1">Date of Birth *</label>
                <input type="date" {...register('dateOfBirth', { required: 'Date of birth is required' })} className="w-full rounded-xl border border-[#222222]/50 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-yellow-500/30 focus:border-yellow-500 transition-all text-white bg-black/50" />
                {errors.dateOfBirth && <p className="text-red-500 text-xs mt-1">{errors.dateOfBirth.message}</p>}
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-400 uppercase tracking-wider ml-1">Employment Type *</label>
                <select {...register('employeeType', { required: 'Employment type is required' })} className="w-full rounded-xl border border-[#222222]/50 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-yellow-500/30 focus:border-yellow-500 transition-all text-white bg-black/50">
                  <option value="Full-time">Full-time</option>
                  <option value="Part-time">Part-time</option>
                  <option value="Contract">Contract</option>
                  <option value="Intern">Intern</option>
                </select>
                {errors.employeeType && <p className="text-red-500 text-xs mt-1">{errors.employeeType.message}</p>}
              </div>

              <div className="md:col-span-2 space-y-1">
                <label className="text-xs font-bold text-gray-400 uppercase tracking-wider ml-1">Current Address *</label>
                <textarea {...register('currentAddress', { required: 'Current address is required' })} rows="2" className="w-full rounded-xl border border-[#222222]/50 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-yellow-500/30 focus:border-yellow-500 transition-all text-white bg-black/50 resize-none" placeholder="Enter your full address"></textarea>
                {errors.currentAddress && <p className="text-red-500 text-xs mt-1">{errors.currentAddress.message}</p>}
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-gradient-to-r from-yellow-400 to-yellow-500 hover:from-yellow-300 hover:to-yellow-400 text-white font-bold py-4 rounded-xl transition-all shadow-lg shadow-yellow-500/20 disabled:opacity-50 flex justify-center items-center gap-2 text-lg"
            >
              {loading ? (
                <>
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  Submitting...
                </>
              ) : (
                'Register Employee'
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default Register;
