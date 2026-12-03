import TemporaryAlert from '../../components/layout/TemporaryAlert.jsx';

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";

import {
  Box,
  Button,
  CircularProgress,
  Container,
  Divider,
  IconButton,
  InputAdornment,
  Paper,
  TextField,
  Typography,
} from "@mui/material";

import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { signIn } from "../../auth/login.js";
import { resendConfirmationEmail } from "../../api/account.js";
import { AUTH_MESSAGES, AuthError } from "../../auth/jwt.js";
import useAuth from "../../auth/useAuth.js";

import { loginSchema } from "../../validations/authSchemas";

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

export default function Login() {
  const [serverError, setServerError] = useState(null);
  const [errorSeverity, setErrorSeverity] = useState('error');
  const [errorCode, setErrorCode] = useState(null);
  const [success, setSuccess] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const request = useMutation({ mutationFn: (data) => signIn(data), retry: false });
  const resendRequest = useMutation({ mutationFn: resendConfirmationEmail, retry: false });

  const navigate = useNavigate();
  const location = useLocation();
  const { reason, version } = useAuth();
  const [dismissedSession, setDismissedSession] = useState(null);
  const sessionEvent = version + ':' + location.key;
  const sessionMessage = AUTH_MESSAGES[reason || location.state?.authReason];

  const {
    register,
    handleSubmit,
    getValues,
    formState: {
      errors,
      isSubmitting,
    },
  } = useForm({
    resolver: yupResolver(loginSchema),
    mode: "onBlur",
  });

  let alertSeverity = 'error';
  if (serverError) {
    alertSeverity = errorSeverity;
  } else if (reason === 'unconfirmed') {
    alertSeverity = 'warning';
  } else if (reason === 'signed_out') {
    alertSeverity = 'info';
  }

  async function handleLogin(data) {
    setServerError(null);
    setErrorSeverity('error');
    setErrorCode(null);
    resendRequest.reset();

    try {
      const destination = await request.mutateAsync(data);
      setSuccess(true);
      navigate(destination, { replace: true });
    } catch (err) {
      if (err instanceof AuthError) {
        setServerError(err.message);
      } else {
        setServerError(AUTH_MESSAGES.failed);
      }
      setErrorCode(err.code);
      if (err.code === 'unconfirmed' || err.code === 'pending') {
        setErrorSeverity('warning');
      } else {
        setErrorSeverity('error');
      }
    }
  }

  function handleResendConfirmation() {
    resendRequest.mutate({ email: getValues("email") });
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
                Login
              </Typography>
            </Box>
          </Box>

          <Box
            sx={{
              display: { xs: "none", sm: "flex" },
              alignItems: "center",
              gap: 0.7,
              bgcolor: colors.secondary,
              color: colors.primary,
              px: 1.5,
              py: 0.7,
              borderRadius: "20px",
            }}
          >
            <MaterialIcon
              name="lock"
              sx={{ fontSize: 16 }}
            />

            <Typography
              sx={{
                fontSize: 11,
                fontWeight: 700,
              }}
            >
              Secure Login
            </Typography>
          </Box>
        </Box>
      </Box>

      <Container
        maxWidth="sm"
        sx={{
          mt: 5,
        }}
      >
        {/* Welcome Section */}
        <Box
          sx={{
            width: "100%",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            textAlign: "center",
            mb: 3,
          }}
        >
          <Typography
            component="h1"
            sx={{
              fontSize: { xs: 28, sm: 34 },
              fontWeight: 800,
              mb: 1,
              color: colors.text,
            }}
          >
            Welcome Back
          </Typography>

          <Typography
            sx={{
              fontSize: 14,
              color: colors.muted,
              maxWidth: 350,
            }}
          >
            Sign in to continue your healthcare journey.
          </Typography>
        </Box>

        {/* Server Error */}
        {!isSubmitting && (serverError || (sessionMessage && dismissedSession !== sessionEvent)) && (
          <TemporaryAlert key={request.submittedAt || sessionEvent}
            onClose={() => { setServerError(null); setDismissedSession(sessionEvent); }}
            severity={alertSeverity}
            sx={{
              mb: 2,
              borderRadius: 3,
            }}
          >
            {serverError || sessionMessage}
          </TemporaryAlert>
        )}

        {/* Extra actions for unconfirmed and rejected accounts */}
        {errorCode === 'unconfirmed' && (
          <Box sx={{ mb: 2 }}>
            <Button
              type="button"
              variant="outlined"
              disabled={resendRequest.isPending}
              onClick={handleResendConfirmation}
              startIcon={
                resendRequest.isPending ? (
                  <CircularProgress size={18} color="inherit" />
                ) : (
                  <MaterialIcon name="forward_to_inbox" />
                )
              }
              sx={{
                borderRadius: 3,
                textTransform: "none",
                fontWeight: 700,
                color: colors.primary,
                borderColor: colors.primary,
              }}
            >
              {resendRequest.isPending ? "Sending..." : "Resend confirmation email"}
            </Button>

            {resendRequest.isSuccess && (
              <TemporaryAlert key={resendRequest.submittedAt} severity="success" sx={{ mt: 2, borderRadius: 3 }}>
                {resendRequest.data?.message || "Confirmation email sent."}
              </TemporaryAlert>
            )}

            {resendRequest.isError && (
              <TemporaryAlert key={resendRequest.submittedAt} severity="error" sx={{ mt: 2, borderRadius: 3 }}>
                {resendRequest.error?.response?.data?.message || "Unable to send the confirmation email. Please try again."}
              </TemporaryAlert>
            )}
          </Box>
        )}

        {errorCode === 'rejected' && (
          <Box sx={{ mb: 2 }}>
            <Box
              component={Link}
              to="/resubmit-certificate"
              sx={{
                color: colors.primary,
                fontSize: 14,
                fontWeight: 700,
                textDecoration: "none",

                "&:hover": {
                  textDecoration: "underline",
                },
              }}
            >
              Upload a new certificate
            </Box>
          </Box>
        )}

        {/* Login Form */}
        <Paper
          elevation={0}
          sx={{
            width: "100%",
            boxSizing: "border-box",
            bgcolor: colors.surface,
            borderRadius: "20px",
            p: { xs: 2.5, sm: 3.5 },
            boxShadow: "0 4px 18px rgba(4,27,60,0.06)",
          }}
        >
          <Box
            component="form"
            onSubmit={handleSubmit(handleLogin)}
            noValidate
            sx={{
              width: "100%",
            }}
          >
            {/* Email Field */}
            <Box
              sx={{
                width: "100%",
                mb: 3,
              }}
            >
              {/* Email Label and Secure */}
              <Box
                sx={{
                  width: "100%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 2,
                  mb: 1,
                }}
              >
                <Typography
                  sx={{
                    fontSize: 13,
                    fontWeight: 600,
                    color: colors.text,
                  }}
                >
                  Email Address
                </Typography>

                <Box
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "flex-end",
                    gap: 0.5,
                    ml: "auto",
                    flexShrink: 0,
                    color: colors.primary,
                  }}
                >
                  <MaterialIcon
                    name="lock"
                    sx={{
                      fontSize: 14,
                    }}
                  />

                  <Typography
                    sx={{
                      fontSize: 11,
                      fontWeight: 600,
                      color: colors.primary,
                    }}
                  >
                    Secure
                  </Typography>
                </Box>
              </Box>

              <TextField
                fullWidth
                type="email"
                size="small"
                placeholder="name@example.com"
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
            <Box
              sx={{
                width: "100%",
                mb: 3,
              }}
            >
              {/* Password Label and Forgot Password */}
              <Box
                sx={{
                  width: "100%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 2,
                  mb: 1,
                }}
              >
                <Typography
                  sx={{
                    fontSize: 13,
                    fontWeight: 600,
                    color: colors.text,
                  }}
                >
                  Password
                </Typography>

                <Box
                  component={Link}
                  to="/sendcode"
                  sx={{
                    ml: "auto",
                    flexShrink: 0,
                    fontSize: 12,
                    color: colors.primary,
                    fontWeight: 700,
                    textDecoration: "none",
                    textAlign: "right",

                    "&:hover": {
                      color: colors.primaryLight,
                      textDecoration: "underline",
                    },
                  }}
                >
                  Forgot password?
                </Box>
              </Box>

              <TextField
                fullWidth
                size="small"
                type={showPassword ? "password" : "text"}
                placeholder="Enter your password"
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

            {/* Submit Button */}
            <Button
              type="submit"
              variant="contained"
              fullWidth
              disabled={isSubmitting || success}
              startIcon={
                isSubmitting ? (
                  <CircularProgress
                    size={18}
                    color="inherit"
                  />
                ) : (
                  <MaterialIcon name="lock_open" />
                )
              }
              sx={{
                height: 52,
                borderRadius: 3,
                bgcolor: colors.primary,
                fontWeight: 700,
                fontSize: 14,
                textTransform: "none",
                boxShadow: "0 4px 14px rgba(0,92,85,0.2)",

                "&:hover": {
                  bgcolor: colors.primaryLight,
                },
              }}
            >
              {isSubmitting
                ? "Signing In..."
                : "Sign In to Portal"}
            </Button>
          </Box>
        </Paper>

        {/* Registration Links */}
        <Paper
          elevation={0}
          sx={{
            width: "100%",
            boxSizing: "border-box",
            bgcolor: colors.surface,
            borderRadius: "18px",
            p: 2.5,
            mt: 3,
            boxShadow: "0 3px 14px rgba(4,27,60,0.05)",
          }}
        >
          {/* Patient Registration */}
          <Box
            sx={{
              width: "100%",
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 1,
              textAlign: "center",
            }}
          >
            <Typography
              sx={{
                fontSize: 14,
                color: colors.muted,
              }}
            >
              New to SmartDHP?
            </Typography>

            <Box
              component={Link}
              to="/register"
              sx={{
                display: "inline-flex",
                alignItems: "center",
                gap: 0.5,
                color: colors.primary,
                fontSize: 14,
                fontWeight: 700,
                textDecoration: "none",

                "&:hover": {
                  textDecoration: "underline",
                },
              }}
            >
              Create Patient Account

              <MaterialIcon
                name="arrow_forward"
                sx={{ fontSize: 17 }}
              />
            </Box>
          </Box>

          <Divider
            sx={{
              my: 2,
              borderColor: "#e8edff",
            }}
          />

          {/* Doctor Registration */}
          <Box
            sx={{
              width: "100%",
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 1,
              textAlign: "center",
            }}
          >
            <Typography
              sx={{
                fontSize: 13,
                color: colors.muted,
              }}
            >
              Are you a licensed clinician?
            </Typography>

            <Box
              component={Link}
              to="/docregister"
              sx={{
                display: "inline-flex",
                alignItems: "center",
                gap: 0.5,
                color: colors.primary,
                fontSize: 13,
                fontWeight: 700,
                textDecoration: "none",

                "&:hover": {
                  textDecoration: "underline",
                },
              }}
            >
              <MaterialIcon
                name="stethoscope"
                sx={{ fontSize: 17 }}
              />

              Join Doctor Network
            </Box>
          </Box>
        </Paper>

        {/* Centered Footer */}
        <Box
          sx={{
            width: "100%",
            mt: 4,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            textAlign: "center",
            gap: 1.2,
          }}
        >
          <Box
            sx={{
              width: "100%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 1,
            }}
          >
            <MaterialIcon
              name="verified_user"
              sx={{
                fontSize: 18,
                color: colors.primary,
              }}
            />

            <Typography
              sx={{
                fontSize: 12,
                color: colors.muted,
              }}
            >
              Secure Healthcare Access
            </Typography>
          </Box>

          <Typography
            sx={{
              fontSize: 11,
              color: colors.muted,
              textAlign: "center",
            }}
          >
            SmartDHP — Your Digital Healthcare Platform
          </Typography>
        </Box>
      </Container>
    </Box>
  );
}
