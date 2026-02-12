import * as FileSystem from 'expo-file-system/legacy';
import { supabase } from './supabase';
import { v4 as uuidv4 } from 'uuid';

export const uploadMediaFile = async (fileUri, folder = 'courses', courseId = null) => {
  try {
    console.log(` Iniciando subida de archivo: ${fileUri}`);
    
    const fileInfo = await FileSystem.getInfoAsync(fileUri);
    if (!fileInfo.exists) {
      throw new Error('El archivo no existe');
    }

    const base64 = await FileSystem.readAsStringAsync(fileUri, {
      encoding: FileSystem.EncodingType.Base64,
    });

    const fileExt = fileUri.split('.').pop().toLowerCase();
    let contentType;
    let folderPath;

    if (['mp4', 'mov', 'avi', 'mkv', 'webm'].includes(fileExt)) {
      contentType = 'video/mp4';
      folderPath = `videos/${folder}`;
    } else if (['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(fileExt)) {
      contentType = `image/${fileExt === 'jpg' ? 'jpeg' : fileExt}`;
      folderPath = `images/${folder}`;
    } else {
      throw new Error('Formato de archivo no soportado');
    }

    const fileName = `${folder}_${uuidv4()}.${fileExt}`;
    const filePath = `${folderPath}/${fileName}`;

    console.log(`📁 Subiendo a: ${filePath}`);
    console.log(`📏 Tamaño: ${fileInfo.size} bytes`);
    console.log(`🎨 Tipo: ${contentType}`);

    const binaryString = atob(base64);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }

    const { data, error: uploadError } = await supabase.storage
      .from('course-media')
      .upload(filePath, bytes, {
        contentType,
        upsert: false,
      });

    if (uploadError) {
      console.error('❌ Error de subida:', uploadError);
      throw uploadError;
    }

    console.log('✅ Archivo subido exitosamente');

    // Obtener URL pública
    const { data: urlData } = supabase.storage
      .from('course-media')
      .getPublicUrl(filePath);

    console.log(`🔗 URL pública: ${urlData.publicUrl}`);

    return {
      success: true,
      url: urlData.publicUrl,
      path: filePath,
      fileName: fileName,
      fileSize: fileInfo.size,
      contentType: contentType
    };
  } catch (error) {
    console.error('❌ Error en uploadMediaFile:', error);
    throw error;
  }
};

export const deleteMediaFile = async (filePath) => {
  try {
    if (!filePath) return { success: true };

    console.log(`🗑️ Eliminando archivo: ${filePath}`);
    
    const { error } = await supabase.storage
      .from('course-media')
      .remove([filePath]);

    if (error) throw error;

    console.log('✅ Archivo eliminado exitosamente');
    return { success: true };
  } catch (error) {
    console.error('❌ Error eliminando archivo:', error);
    return { success: false, error: error.message };
  }
};

export const getFileInfo = async (url) => {
  try {
    const urlObj = new URL(url);
    const path = urlObj.pathname.split('/course-media/')[1];
    
    if (!path) throw new Error('URL inválido');

    const { data, error } = await supabase.storage
      .from('course-media')
      .getPublicUrl(path);

    if (error) throw error;

    return {
      url: data.publicUrl,
      path: path,
      exists: true
    };
  } catch (error) {
    console.error('Error obteniendo información del archivo:', error);
    return { exists: false, error: error.message };
  }
};

export const compressVideo = async (videoUri, options = {}) => {
  try {
    console.log('🎬 Comprimiendo video...');
    
    console.log('⚠️ Compresión no implementada, usando video original');
    return videoUri;
  } catch (error) {
    console.error('❌ Error comprimiendo video:', error);
    return videoUri; // Fallback al video original
  }
};

export const validateVideoFile = async (videoUri) => {
  try {
    const fileInfo = await FileSystem.getInfoAsync(videoUri);
    
    if (!fileInfo.exists) {
      return { valid: false, error: 'El archivo no existe' };
    }

    const maxSize = 100 * 1024 * 1024; // 100MB
    if (fileInfo.size > maxSize) {
      return { 
        valid: false, 
        error: `El video es demasiado grande (${(fileInfo.size / 1024 / 1024).toFixed(2)}MB). Máximo: 100MB` 
      };
    }

    const fileExt = videoUri.split('.').pop().toLowerCase();
    const allowedExtensions = ['mp4', 'mov', 'avi', 'mkv', 'webm'];
    
    if (!allowedExtensions.includes(fileExt)) {
      return { 
        valid: false, 
        error: `Formato no soportado: .${fileExt}. Formatos permitidos: ${allowedExtensions.join(', ')}` 
      };
    }

    return { 
      valid: true, 
      size: fileInfo.size,
      extension: fileExt 
    };
  } catch (error) {
    return { valid: false, error: error.message };
  }
};

export const uploadCourseThumbnail = async (imageUri, courseId) => {
  try {
    console.log(`🖼️ Subiendo thumbnail para curso: ${courseId}`);
    
    const result = await uploadMediaFile(imageUri, 'thumbnails', courseId);
    
    const { error: updateError } = await supabase
      .from('courses')
      .update({ thumbnail_url: result.url })
      .eq('id', courseId);

    if (updateError) throw updateError;

    console.log('✅ Thumbnail actualizado en la base de datos');
    return result;
  } catch (error) {
    console.error('❌ Error subiendo thumbnail:', error);
    throw error;
  }
};

export const uploadCourseVideo = async (videoUri, courseId, videoType = 'trailer') => {
  try {
    console.log(`🎥 Subiendo video (${videoType}) para curso: ${courseId}`);
    
    const validation = await validateVideoFile(videoUri);
    if (!validation.valid) {
      throw new Error(validation.error);
    }
    
    let finalVideoUri = videoUri;
    if (validation.size > 20 * 1024 * 1024) { // 20MB
      console.log('📦 Video grande, comprimiendo...');
      finalVideoUri = await compressVideo(videoUri);
    }
    
    const result = await uploadMediaFile(finalVideoUri, videoType === 'trailer' ? 'trailers' : 'lessons', courseId);
    
    const updateData = videoType === 'trailer' 
      ? { trailer_url: result.url }
      : { video_url: result.url };
    
    const { error: updateError } = await supabase
      .from('courses')
      .update(updateData)
      .eq('id', courseId);

    if (updateError) throw updateError;

    console.log(`✅ Video (${videoType}) actualizado en la base de datos`);
    return result;
  } catch (error) {
    console.error(`❌ Error subiendo video (${videoType}):`, error);
    throw error;
  }
};

export const uploadCourseAssets = async (assets, courseId) => {
  try {
    console.log(`📦 Subiendo múltiples assets para curso: ${courseId}`);
    
    const results = {
      thumbnail: null,
      cover: null,
      trailer: null,
      lessons: []
    };

    if (assets.thumbnail) {
      console.log('🖼️ Subiendo thumbnail...');
      results.thumbnail = await uploadMediaFile(assets.thumbnail, 'thumbnails', courseId);
    }

    if (assets.cover) {
      console.log('🖼️ Subiendo cover...');
      results.cover = await uploadMediaFile(assets.cover, 'covers', courseId);
    }

    if (assets.trailer) {
      console.log('🎥 Subiendo trailer...');
      results.trailer = await uploadMediaFile(assets.trailer, 'trailers', courseId);
    }

    if (assets.lessons && Array.isArray(assets.lessons)) {
      console.log(`📚 Subiendo ${assets.lessons.length} lecciones...`);
      
      for (let i = 0; i < assets.lessons.length; i++) {
        const lesson = assets.lessons[i];
        if (lesson.videoUri) {
          console.log(`📹 Subiendo lección ${i + 1}...`);
          const lessonResult = await uploadMediaFile(lesson.videoUri, 'lessons', courseId);
          results.lessons.push({
            index: i,
            ...lessonResult,
            title: lesson.title || `Lección ${i + 1}`
          });
        }
      }
    }

    console.log('✅ Todos los assets subidos exitosamente');
    return results;
  } catch (error) {
    console.error('❌ Error subiendo assets:', error);
    throw error;
  }
};

export const cleanupUnusedFiles = async (courseId) => {
  try {
    console.log(`🧹 Limpiando archivos no utilizados para curso: ${courseId}`);
    
    const { data: course, error: courseError } = await supabase
      .from('courses')
      .select('thumbnail_url, cover_url, trailer_url, lessons')
      .eq('id', courseId)
      .single();

    if (courseError) throw courseError;

    const { data: allFiles, error: listError } = await supabase.storage
      .from('course-media')
      .list();

    if (listError) throw listError;

    const usedUrls = [];
    if (course.thumbnail_url) usedUrls.push(course.thumbnail_url);
    if (course.cover_url) usedUrls.push(course.cover_url);
    if (course.trailer_url) usedUrls.push(course.trailer_url);
    
    if (course.lessons && Array.isArray(course.lessons)) {
      course.lessons.forEach(lesson => {
        if (lesson.video_url) usedUrls.push(lesson.video_url);
      });
    }

    const usedPaths = usedUrls.map(url => {
      try {
        const urlObj = new URL(url);
        return urlObj.pathname.split('/course-media/')[1];
      } catch {
        return null;
      }
    }).filter(path => path);

    const filesToDelete = allFiles.filter(file => {
      const filePath = file.name;
      return !usedPaths.some(usedPath => usedPath.includes(filePath));
    });

    if (filesToDelete.length > 0) {
      console.log(`🗑️ Eliminando ${filesToDelete.length} archivos no utilizados...`);
      
      const filePaths = filesToDelete.map(file => file.name);
      const { error: deleteError } = await supabase.storage
        .from('course-media')
        .remove(filePaths);

      if (deleteError) throw deleteError;

      console.log(`✅ ${filesToDelete.length} archivos eliminados`);
    } else {
      console.log('✅ No hay archivos para limpiar');
    }

    return { success: true, deleted: filesToDelete.length };
  } catch (error) {
    console.error('❌ Error limpiando archivos:', error);
    return { success: false, error: error.message };
  }
};

app.post('/create-payment-intent', async (req, res) => {
  try {
    const { courseId, userId, courseTitle } = req.body;

    console.log('Datos recibidos:', { courseId, userId, courseTitle });

    if (!courseId || !userId) {
      console.error('Faltan datos requeridos: courseId o userId');
      return res.status(400).json({ error: 'courseId y userId requeridos' });
    }

    // Verificar usuario
    const { data: user, error: userError } = await supabase
      .from('users')
      .select('id, role')
      .eq('id', userId)
      .single();

    if (userError || !user || user.role !== 'client') {
      console.error('Usuario inválido:', userError);
      return res.status(400).json({ error: 'Usuario inválido' });
    }

    console.log('Usuario verificado:', user);

    const { data: course, error: courseError } = await supabase
      .from('courses')
      .select('price, discount_percentage, minimum_gain, is_published')
      .eq('id', courseId)
      .single();

    if (courseError || !course) {
      console.error('Curso no encontrado o error en la consulta:', courseError);
      return res.status(404).json({ error: 'Curso no encontrado' });
    }

    if (!course.is_published) {
      console.error('El curso no está publicado:', course);
      return res.status(400).json({ error: 'El curso no está publicado' });
    }

    console.log('Curso encontrado:', course);

    const finalAmount = calculateDiscountedPrice(
      course.price,
      course.discount_percentage,
      course.minimum_gain
    );

    console.log('Precio final calculado:', finalAmount);

    const paymentIntent = await stripeClient.paymentIntents.create({
      amount: Math.round(finalAmount * 100),
      currency: 'mxn',
      automatic_payment_methods: { enabled: true },
      metadata: { userId, courseId, courseTitle, finalAmount },
    });

    console.log('PaymentIntent creado:', paymentIntent);

    res.json({ clientSecret: paymentIntent.client_secret });
  } catch (error) {
    console.error('Error creando PaymentIntent:', error);
    res.status(500).json({ error: error.message });
  }
});