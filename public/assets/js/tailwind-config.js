tailwind.config = {
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        label: ['Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        kopiy: {
          canvas: '#FAF7F2',
          surface: '#FFFFFF',
          subtle: '#FFF4EB',
          warm: '#F5E6D3',
          border: '#EAE5D9',
          primary: '#4A2E18',
          'primary-hover': '#3B2413',
          'primary-active': '#26190E',
          accent: '#C87D32',
          'accent-hover': '#AD6926',
          'accent-text': '#8E4E00',
          ink: '#25190F',
          muted: '#5F5146',
          placeholder: '#8C7D71',
          danger: '#BA1A1A',
          'danger-bg': '#FFDAD6',
          'danger-text': '#93000A',
        },
      },
      boxShadow: {
        soft: '0 4px 20px -2px rgba(38, 25, 14, 0.05), 0 2px 6px -1px rgba(38, 25, 14, 0.03)',
        float: '0 10px 28px -4px rgba(38, 25, 14, 0.18)',
      },
    },
  },
};
