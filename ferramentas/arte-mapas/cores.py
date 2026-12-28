def linear(c):
    """De sRGB (0 a 255) para o espaço linear do Blender."""
    return ((c / 255 + .055) / 1.055) ** 2.4 if c > 10 else c / 255 / 12.92
