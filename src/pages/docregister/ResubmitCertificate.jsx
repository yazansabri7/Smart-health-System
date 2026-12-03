import TemporaryAlert from '../../components/layout/TemporaryAlert.jsx';

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";

import {
  Box,
  Button,
  CircularProgress,
  Container,
  IconButton,
  InputAdornment,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";

import { useForm, useWatch } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import { Link, useNavigate } from "react-router-dom";
import { resubmitDoctorCertificate } from "../../api/account.js";

import { resubmitCertificateSchema } from "../../validations/authSchemas";

import { authColors as colors } from '../../config/authColors.js';

function MaterialIcon({ name, sx = {} }) {
  return (
    <Box
      component="span"
      className="material-symbols-outlined"
      aria-hidden="true"
      sx={{
        fontFamily: "Material Symbols Outlined",
        fontSize: 22,
        lineHeight: 1,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
        ...sx,
      }}
    >
      {name}
    </Box>
  );
}

const fieldSx = {
  width: "100%",

  "& .MuiOutlinedInput-root": {
    minHeight: 52,
    borderRadius: "12px",
    bgcolor: colors.field,

    "& fieldset": {
      borderColor: "transparent",
    },

    "&:hover fieldset": {
      borderColor: "#bdc9c6",
    },

    "&.Mui-focused": {
      bgcolor: "#fff",

      "& fieldset": {
        borderColor: colors.primaryLight,
        borderWidth: 2,
      },
    },
  },

  "& .MuiInputBase-input": {
    fontSize: 14,
    color: colors.text,
  },

  "& .MuiInputAdornment-root": {
    color: "#6e7977",
  },
};

export default function ResubmitCertificate() {
  const [serverError, setServerError] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);
  const [showPassword, setShowPassword] = useState(false);

  const request = useMutation({ mutationFn: resubmitDoctorCertificate, retry: false });

  const navigate = useNavigate();

  const {
    register,
    control,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: yupResolver(resubmitCertificateSchema),
    mode: "onBlur",
    defaultValues: {
      email: "",
      password: "",
      certificate: null,
    },
  });

  const certificate = useWatch({ control, name: "certificate" });

  function handleCertificateChange(event) {
    const selected = event.target.files?.[0];
    event.target.value = "";
    if (!selected) return;
    setValue("certificate", selected, {
      shouldValidate: true,
      shouldDirty: true,
      shouldTouch: true,
    });
  }

  async function handleResubmit(data) {
    setServerError(null);

    try {
      const result = await request.mutateAsync(data);

      setSuccessMessage(
        result?.message ||
          "Certificate uploaded. Your account will be activated after an admin reviews it."
      );
    } catch (err) {
      const backendErrors = err.response?.data?.errors;
      const backendMessage = err.response?.data?.message;

      if (Array.isArray(backendErrors) && backendErrors.length > 0) {
        setServerError(backendErrors.join("\n"));
      } else if (typeof backendMessage === "string" && backendMessage.trim()) {
        setServerError(backendMessage);
      } else {
        setServerError(
          "Unable to upload the certificate. Please check your information and try again."
        );
      }
    }
  }

  return (
    <Box
      sx={{
        minHeight: "100vh",
        bgcolor: colors.background,
        color: colors.text,
        pb: 5,
        fontFamily: "'Plus Jakarta Sans', sans-serif",
      }}
    >
      {/* Fonts */}
      <Box
        component="style"
        dangerouslySetInnerHTML={{
          __html: `
            @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Material+Symbols+Outlined&display=swap');
          `,
        }}
      />

      {/* Header */}
      <Box className="auth-legacy-header"
        sx={{
          bgcolor: "rgba(249,249,255,0.95)",
          backdropFilter: "blur(16px)",
          boxShadow: "0 1px 8px rgba(0,0,0,0.04)",
          px: { xs: 2, sm: 4 },
          py: 1.5,
        }}
      >
        <Box
          sx={{
            width: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 1.5,
            }}
          >
            <IconButton
              onClick={() => navigate(-1)}
              sx={{ color: colors.muted }}
              aria-label="Go back"
            >
              <MaterialIcon name="arrow_back" />
            </IconButton>

            <Box
              sx={{
                width: 40,
                height: 40,
                borderRadius: 3,
                bgcolor: colors.secondary,
                color: colors.primary,
                display: "grid",
                placeItems: "center",
              }}
            >
              <MaterialIcon name="health_and_safety" />
            </Box>

            <Box>
              <Typography
                sx={{
                  fontSize: 19,
                  fontWeight: 800,
                  color: colors.primary,
                  lineHeight: 1.2,
                }}
              >
                SmartDHP
              </Typography>

              <Typography
                sx={{
                  fontSize: 11,
                  color: colors.muted,
                }}
              >
                Doctor Certificate
              </Typography>
            </Box>
          </Box>
        </Box>
      </Box>

      <Container
        maxWidth="sm"
        sx={{
          mt: 5,
        }}
      >
        <Paper
          elevation={0}
          sx={{
            width: "100%",
            boxSizing: "border-box",
            bgcolor: colors.surface,
            borderRadius: "24px",
            p: { xs: 2.5, sm: 4 },
            boxShadow: "0 4px 18px rgba(4,27,60,0.06)",
          }}
        >
          {/* Heading */}
          <Typography
            component="h1"
            sx={{
              fontSize: { xs: 25, sm: 30 },
              fontWeight: 800,
              textAlign: "center",
              mb: 1,
              color: colors.text,
            }}
          >
            Upload a New Certificate
          </Typography>

          <Typography
            sx={{
              fontSize: 14,
              lineHeight: 1.7,
              color: colors.muted,
              textAlign: "center",
              maxWidth: 340,
              mx: "auto",
              mb: 3,
            }}
          >
            Enter your account details and upload a new
            certificate for the admin to review.
          </Typography>

          {/* Server Error */}
          {serverError && (
            <TemporaryAlert key={request.submittedAt}
              severity="error"
              onClose={() => setServerError(null)}
              sx={{
                mb: 2,
                borderRadius: 3,
                whiteSpace: "pre-line",
              }}
            >
              {serverError}
            </TemporaryAlert>
          )}

          {successMessage ? (
            /* Success State */
            <Box
              sx={{
                width: "100%",
                boxSizing: "border-box",
              }}
            >
              <Box
                sx={{
                  bgcolor: "rgba(206,229,223,0.55)",
                  borderRadius: 3,
                  p: 2.5,
                  mb: 3,
                }}
              >
                <Typography
                  sx={{
                    fontSize: 13,
                    lineHeight: 1.8,
                    color: colors.text,
                  }}
                >
                  {successMessage}
                </Typography>
              </Box>

              <Button
                variant="contained"
                fullWidth
                onClick={() => navigate("/login")}
                sx={{
                  height: 52,
                  borderRadius: 3,
                  bgcolor: colors.primary,
                  fontWeight: 700,
                  textTransform: "none",

                  "&:hover": {
                    bgcolor: colors.primaryLight,
                  },
                }}
              >
                Back to Login
              </Button>
            </Box>
          ) : (
            /* Resubmit Form */
            <Box
              component="form"
              onSubmit={handleSubmit(handleResubmit)}
              noValidate
              sx={{
                width: "100%",
              }}
            >
              {/* Email Field */}
              <Box sx={{ width: "100%", mb: 3 }}>
                <Typography
                  sx={{
                    fontSize: 13,
                    fontWeight: 600,
                    color: colors.text,
                    mb: 1,
                  }}
                >
                  Email Address
                </Typography>

                <TextField
                  fullWidth
                  type="email"
                  size="small"
                  placeholder="name@example.com"
                  autoComplete="email"
                  {...register("email")}
                  error={!!errors.email}
                  helperText={errors.email?.message}
                  sx={fieldSx}
                  slotProps={{
                      htmlInput: { 'aria-label': 'Email address' },
                    input: {
                      startAdornment: (
                        <InputAdornment position="start">
                          <MaterialIcon name="mail" />
                        </InputAdornment>
                      ),
                    },
                  }}
                />
              </Box>

              {/* Password Field */}
              <Box sx={{ width: "100%", mb: 3 }}>
                <Typography
                  sx={{
                    fontSize: 13,
                    fontWeight: 600,
                    color: colors.text,
                    mb: 1,
                  }}
                >
                  Password
                </Typography>

                <TextField
                  fullWidth
                  size="small"
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  {...register("password")}
                  error={!!errors.password}
                  helperText={errors.password?.message}
                  sx={fieldSx}
                  slotProps={{
                      htmlInput: { 'aria-label': 'Password' },
                    input: {
                      startAdornment: (
                        <InputAdornment position="start">
                          <MaterialIcon name="key" />
                        </InputAdornment>
                      ),

                      endAdornment: (
                        <InputAdornment position="end">
                          <IconButton
                            type="button"
                            edge="end"
                            onClick={() =>
                              setShowPassword((prev) => !prev)
                            }
                            aria-label={
                              showPassword
                                ? "Hide password"
                                : "Show password"
                            }
                          >
                            <MaterialIcon
                              name={
                                showPassword
                                  ? "visibility_off"
                                  : "visibility"
                              }
                            />
                          </IconButton>
                        </InputAdornment>
                      ),
                    },
                  }}
                />
              </Box>

              {/* Certificate Field */}
              <Box sx={{ width: "100%", mb: 3 }}>
                <Typography
                  sx={{
                    fontSize: 13,
                    fontWeight: 600,
                    color: colors.text,
                    mb: 1,
                  }}
                >
                  Certificate File
                </Typography>

                <Stack
                  direction="row"
                  spacing={1.5}
                  alignItems="center"
                  sx={{ minWidth: 0 }}
                >
                  <Button
                    component="label"
                    variant="outlined"
                    startIcon={<MaterialIcon name="upload_file" />}
                    sx={{
                      flexShrink: 0,
                      borderRadius: "12px",
                      textTransform: "none",
                      fontWeight: 700,
                      color: colors.primary,
                      borderColor: errors.certificate
                        ? "#ba1a1a"
                        : colors.primary,
                    }}
                  >
                    Upload certificate
                    <input
                      type="file"
                      name="certificate"
                      aria-label="Upload certificate"
                      style={{
                        position: "absolute",
                        width: 1,
                        height: 1,
                        overflow: "hidden",
                        clipPath: "inset(50%)",
                      }}
                      onChange={handleCertificateChange}
                    />
                  </Button>

                  <Typography
                    sx={{
                      fontSize: 12,
                      color: colors.muted,
                      minWidth: 0,
                      overflowWrap: "anywhere",
                    }}
                  >
                    {certificate
                      ? `${certificate.name} (${(certificate.size / 1024 / 1024).toFixed(2)} MB)`
                      : "No file selected"}
                  </Typography>
                </Stack>

                {errors.certificate?.message && (
                  <Typography
                    sx={{
                      mt: 0.7,
                      fontSize: 11.5,
                      color: "#ba1a1a",
                    }}
                  >
                    {errors.certificate.message}
                  </Typography>
                )}
              </Box>

              {/* Submit */}
              <Button
                type="submit"
                variant="contained"
                fullWidth
                disabled={isSubmitting}
                endIcon={
                  isSubmitting ? (
                    <CircularProgress
                      size={18}
                      color="inherit"
                    />
                  ) : (
                    <MaterialIcon name="arrow_forward" />
                  )
                }
                sx={{
                  height: 52,
                  borderRadius: 3,
                  bgcolor: colors.primary,
                  fontSize: 14,
                  fontWeight: 700,
                  textTransform: "none",
                  boxShadow:
                    "0 4px 14px rgba(0,92,85,0.2)",

                  "&:hover": {
                    bgcolor: colors.primaryLight,
                  },
                }}
              >
                {isSubmitting
                  ? "Uploading..."
                  : "Upload Certificate"}
              </Button>
            </Box>
          )}
        </Paper>

        {/* Back to Login */}
        <Box
          sx={{
            width: "100%",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            mt: 3,
          }}
        >
          <Box
            component={Link}
            to="/login"
            sx={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 1,
              color: colors.primary,
              fontSize: 14,
              fontWeight: 700,
              textDecoration: "none",
              py: 1,

              "&:hover": {
                color: colors.primaryLight,
                textDecoration: "underline",
              },
            }}
          >
            <MaterialIcon
              name="arrow_back"
              sx={{ fontSize: 18 }}
            />

            Back to Login
          </Box>
        </Box>
      </Container>
    </Box>
  );
}
