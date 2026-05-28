function getUserRole(session) {
  return session?.user?.tipo_usuario || "";
}

export function ensureRouteAccess(route, session) {
  if (!route) {
    return "login";
  }

  if (route.public) {
    return route.name;
  }

  const role = getUserRole(session);

  if (!role) {
    return "login";
  }

  if (!route.roles?.length) {
    return route.name;
  }

  return route.roles.includes(role) ? route.name : "login";
}
