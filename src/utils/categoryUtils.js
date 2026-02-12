import { supabase } from './supabase';

export const categoryUtils = {
  async getAllCategories() {
    try {
      const { data, error } = await supabase
        .from('categories')
        .select('*')
        .order('name');

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error('Error obteniendo categorías:', error);
      return [];
    }
  },

  async getCategoryById(id) {
    try {
      const { data, error } = await supabase
        .from('categories')
        .select('*')
        .eq('id', id)
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Error obteniendo categoría:', error);
      return null;
    }
  },

  async getAllLevels() {
    try {
      const { data, error } = await supabase
        .from('levels')
        .select('*')
        .order('order_index');

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error('Error obteniendo niveles:', error);
      return [];
    }
  },

  formatLevel(level) {
    const levelMap = {
      'beginner': 'Principiante',
      'intermediate': 'Intermedio',
      'advanced': 'Avanzado',
      'principiante': 'Principiante',
      'intermedio': 'Intermedio',
      'avanzado': 'Avanzado'
    };
    return levelMap[level?.toLowerCase()] || level || 'Principiante';
  },

  getCategoryColor(categoryName) {
    const colors = {
      'Electrónica': '#6366F1', // Indigo
      'Tecnología': '#10B981',  // Emerald
    };
    return colors[categoryName] || '#6B7280';
  },

  getCategoryIcon(categoryName) {
    const icons = {
      'Electrónica': 'chip',
      'Tecnología': 'code-braces',
    };
    return icons[categoryName] || 'book';
  }
};